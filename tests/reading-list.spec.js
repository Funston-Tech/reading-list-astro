import { expect, test } from '@playwright/test';

import { STORAGE_KEY } from '../src/scripts/library.js';

const title = 'The Paper Observatory';

function bookItem(page, bookTitle) {
  return page.locator('.book-item').filter({
    has: page.getByRole('heading', { name: bookTitle, exact: true }),
  });
}

test('a book can be added, edited, tracked, and removed across reloads', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.book-item')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'The Clockwork Garden' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Letters from the Night Train' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A Field Guide to Clouds' })).toBeVisible();

  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Author', { exact: true }).fill('Rowan Hale');
  await page.getByLabel('Reading status', { exact: true }).selectOption('to-read');
  await page.getByRole('button', { name: 'Add book', exact: true }).click();
  await expect(bookItem(page, title)).toBeVisible();

  await page.reload();
  await expect(page.locator('.book-item')).toHaveCount(4);
  await expect(bookItem(page, title)).toBeVisible();

  await page.getByRole('button', { name: `Edit ${title}`, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Edit book', exact: true })).toBeVisible();
  await page.getByLabel('Author', { exact: true }).fill('Rowan H. Hale');
  await page.getByLabel('Reading status', { exact: true }).selectOption('reading');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();

  await page.reload();
  const savedBook = bookItem(page, title);
  await expect(savedBook.locator('.book-author')).toHaveText('by Rowan H. Hale');
  await expect(savedBook.getByLabel(`Status for ${title}`, { exact: true })).toHaveValue('reading');

  await savedBook.getByLabel(`Status for ${title}`, { exact: true }).selectOption('finished');
  await page.reload();
  await expect(bookItem(page, title).getByLabel(`Status for ${title}`, { exact: true })).toHaveValue('finished');
  await expect(page.locator('#finished-count')).toHaveText('2');

  page.on('dialog', (dialog) => dialog.accept());
  while ((await page.locator('.book-item').count()) > 0) {
    await page.locator('.book-item').first().getByRole('button', { name: /^Remove / }).click();
  }

  await expect(page.locator('.book-item')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();

  await page.reload();
  await expect(page.locator('.book-item')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Your shelf is empty' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The Clockwork Garden' })).toHaveCount(0);

  const savedBooks = await page.evaluate((key) => {
    return JSON.parse(localStorage.getItem(key)).books;
  }, STORAGE_KEY);
  expect(savedBooks).toEqual([]);
});
