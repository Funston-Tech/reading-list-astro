# My Reading List

A small, responsive personal reading list built with Astro. It runs entirely in the browser and includes an HTML interface for managing books.

## Features

- Add a book with a title, author, and reading status.
- Edit book details or change its status directly from the list.
- Remove books, with a confirmation step.
- Start with three fictional books on the first visit.
- Keep changes in the browser's local storage, including an empty list after every book has been removed.
- Continue using the list for the current page if browser storage is unavailable.

## Requirements

- Node.js 22.23.4 or newer
- npm 9.6.5 or newer

Dependencies are pinned in `package.json` and `package-lock.json`.

## Run locally

```sh
npm ci
npm run dev
```

Open the local address printed by Astro, normally `http://localhost:4321`. Stop the development server with:

```sh
npx astro dev stop
```

## Production build

```sh
npm run build
npm run preview
```

The static site is generated in `dist/`. Stop the preview server with `npx astro preview stop`.

## Local data

Books are stored under the `my-reading-list.books.v1` local-storage key. Nothing is sent to a server. The three starter books are created only when that key is absent; a saved empty array remains empty on subsequent visits. Clearing the site's browser storage resets this first-visit behavior.

If saved data cannot be parsed, the app opens and saves an empty list. If storage access is blocked, the app shows a notice and keeps changes in memory until the page is reloaded.

## Checks

Install the test browser once, then run the storage tests, browser round trip, and production build:

```sh
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npx playwright install chromium
npm test
PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npm run test:ui
npm run build
```

The checks completed successfully:

- `npm test`: 6 tests covering first-use seeding, add/edit/remove round trips, all statuses, the persisted empty list, malformed saved data, and unavailable storage.
- `PLAYWRIGHT_BROWSERS_PATH=.playwright-browsers npm run test:ui`: 1 Chromium test passed against the built app, including reloads after edits and after deleting every book.
- `npm run build`: the static production site built successfully.
