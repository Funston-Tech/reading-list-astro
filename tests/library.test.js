import assert from 'node:assert/strict';
import test from 'node:test';

import { createBookStore, STATUSES, STORAGE_KEY } from '../src/scripts/library.js';

class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.has(key) ? this.values.get(key) : null;
  }

  setItem(key, value) {
    this.values.set(key, String(value));
  }
}

const newBook = {
  title: 'The Paper Observatory',
  author: 'Rowan Hale',
  status: 'to-read',
};

test('first use seeds and saves three books without duplicating them on reload', () => {
  const storage = new MemoryStorage();
  const store = createBookStore(storage);
  const books = store.getBooks();

  assert.equal(books.length, 3);
  assert.deepEqual(
    books.map((book) => book.status).sort(),
    ['finished', 'reading', 'to-read'],
  );
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).books.length, 3);
  assert.equal(store.isPersistent(), true);

  const reloaded = createBookStore(storage);
  assert.deepEqual(reloaded.getBooks(), books);
});

test('add, edit, status changes, and deleting every book survive reloads', () => {
  const storage = new MemoryStorage();
  const store = createBookStore(storage, { createId: () => 'book-paper-observatory' });
  const added = store.addBook({
    title: '  The Paper Observatory  ',
    author: '  Rowan Hale  ',
    status: 'to-read',
  });

  assert.equal(added.title, newBook.title);
  assert.equal(added.author, newBook.author);

  store.updateBook(added.id, {
    title: newBook.title,
    author: 'Rowan H. Hale',
    status: 'reading',
  });
  store.setStatus(added.id, 'finished');

  let reloaded = createBookStore(storage);
  assert.equal(reloaded.getBooks().length, 4);
  assert.deepEqual(
    reloaded.getBooks().find((book) => book.id === added.id),
    {
      id: added.id,
      title: newBook.title,
      author: 'Rowan H. Hale',
      status: 'finished',
    },
  );

  for (const book of reloaded.getBooks()) {
    assert.equal(reloaded.removeBook(book.id), true);
  }
  assert.deepEqual(reloaded.getBooks(), []);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)).books, []);

  reloaded = createBookStore(storage);
  assert.deepEqual(reloaded.getBooks(), []);
  assert.equal(reloaded.didRecover(), false);
});

test('all supported statuses can be saved and invalid details are rejected', () => {
  const storage = new MemoryStorage();
  const store = createBookStore(storage, { createId: () => 'book-status-check' });
  const book = store.addBook(newBook);

  for (const { value } of STATUSES) {
    store.setStatus(book.id, value);
    const reloaded = createBookStore(storage);
    assert.equal(reloaded.getBooks().at(-1).status, value);
  }

  assert.throws(
    () => store.addBook({ title: ' ', author: 'Author', status: 'to-read' }),
    /Enter both a title and an author/,
  );
  assert.throws(() => store.setStatus(book.id, 'paused'), /valid reading status/);
  assert.equal(createBookStore(storage).getBooks().length, 4);
});

test('a malformed saved payload becomes a stable empty list', () => {
  const storage = new MemoryStorage();
  storage.setItem(STORAGE_KEY, '{not valid JSON');

  const store = createBookStore(storage);
  assert.deepEqual(store.getBooks(), []);
  assert.equal(store.didRecover(), true);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)).books, []);

  const reloaded = createBookStore(storage);
  assert.deepEqual(reloaded.getBooks(), []);
  assert.equal(reloaded.didRecover(), false);
});

test('unavailable storage falls back to a usable in-memory list', () => {
  const blockedStorage = {
    getItem() {
      throw new Error('Storage is blocked');
    },
    setItem() {
      throw new Error('Storage is blocked');
    },
  };
  const store = createBookStore(blockedStorage, { createId: () => 'book-memory' });

  assert.equal(store.getBooks().length, 3);
  assert.equal(store.isPersistent(), false);
  store.addBook(newBook);
  store.setStatus('book-memory', 'reading');
  assert.equal(store.getBooks().at(-1).status, 'reading');

  for (const book of store.getBooks()) {
    store.removeBook(book.id);
  }
  assert.deepEqual(store.getBooks(), []);
  assert.equal(store.isPersistent(), false);
});

test('callers cannot mutate store data through returned books', () => {
  const store = createBookStore(new MemoryStorage());
  const books = store.getBooks();
  books[0].title = 'Changed outside the store';

  assert.notEqual(store.getBooks()[0].title, books[0].title);
});
