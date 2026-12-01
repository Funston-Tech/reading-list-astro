export const STORAGE_KEY = 'my-reading-list.books.v1';

export const STATUSES = Object.freeze([
  { value: 'to-read', label: 'To read' },
  { value: 'reading', label: 'Reading' },
  { value: 'finished', label: 'Finished' },
]);

const STATUS_VALUES = new Set(STATUSES.map((status) => status.value));
const STORAGE_VERSION = 1;

const SEED_BOOKS = [
  {
    id: 'seed-clockwork-garden',
    title: 'The Clockwork Garden',
    author: 'Mara Ellison',
    status: 'reading',
  },
  {
    id: 'seed-night-train',
    title: 'Letters from the Night Train',
    author: 'Theo Bennett',
    status: 'to-read',
  },
  {
    id: 'seed-cloud-atlas',
    title: 'A Field Guide to Clouds',
    author: 'Ines Marlow',
    status: 'finished',
  },
];

function seedBooks() {
  return SEED_BOOKS.map((book) => ({ ...book }));
}

function createId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `book-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeDetails(details) {
  const title = typeof details.title === 'string' ? details.title.trim() : '';
  const author = typeof details.author === 'string' ? details.author.trim() : '';
  const status = details.status;

  if (!title || !author) {
    throw new Error('Enter both a title and an author.');
  }

  if (!STATUS_VALUES.has(status)) {
    throw new Error('Choose a valid reading status.');
  }

  return { title, author, status };
}

function normalizeSavedBook(book) {
  if (!book || typeof book.id !== 'string' || !book.id.trim()) {
    throw new Error('Invalid saved book.');
  }

  return { id: book.id, ...normalizeDetails(book) };
}

function writeBooks(storage, books) {
  if (!storage) {
    return false;
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: STORAGE_VERSION, books }),
    );
    return true;
  } catch {
    return false;
  }
}

function readInitialBooks(storage) {
  if (!storage) {
    return { books: seedBooks(), persistent: false, recovered: false };
  }

  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { books: seedBooks(), persistent: false, recovered: false };
  }

  if (raw === null) {
    const books = seedBooks();
    return {
      books,
      persistent: writeBooks(storage, books),
      recovered: false,
    };
  }

  try {
    const payload = JSON.parse(raw);
    if (
      !payload ||
      payload.version !== STORAGE_VERSION ||
      !Array.isArray(payload.books)
    ) {
      throw new Error('Invalid saved list.');
    }

    return {
      books: payload.books.map(normalizeSavedBook),
      persistent: true,
      recovered: false,
    };
  } catch {
    const books = [];
    return {
      books,
      persistent: writeBooks(storage, books),
      recovered: true,
    };
  }
}

/**
 * Create an in-memory library mirrored to the supplied Storage-compatible object.
 * Every mutation is kept in memory even when browser storage is unavailable.
 */
export function createBookStore(storage, options = {}) {
  const idFactory = options.createId ?? createId;
  const initial = readInitialBooks(storage);
  let books = initial.books;
  let persistent = initial.persistent;

  function persist() {
    persistent = writeBooks(storage, books);
  }

  return {
    getBooks() {
      return books.map((book) => ({ ...book }));
    },

    addBook(details) {
      const book = { id: idFactory(), ...normalizeDetails(details) };
      books = [...books, book];
      persist();
      return { ...book };
    },

    updateBook(id, details) {
      const index = books.findIndex((book) => book.id === id);
      if (index === -1) {
        throw new Error('This book is no longer in your reading list.');
      }

      const updated = { id, ...normalizeDetails(details) };
      books = books.map((book, bookIndex) =>
        bookIndex === index ? updated : book,
      );
      persist();
      return { ...updated };
    },

    setStatus(id, status) {
      if (!STATUS_VALUES.has(status)) {
        throw new Error('Choose a valid reading status.');
      }

      const book = books.find((candidate) => candidate.id === id);
      if (!book) {
        throw new Error('This book is no longer in your reading list.');
      }

      books = books.map((candidate) =>
        candidate.id === id ? { ...candidate, status } : candidate,
      );
      persist();
      return { ...book, status };
    },

    removeBook(id) {
      const nextBooks = books.filter((book) => book.id !== id);
      if (nextBooks.length === books.length) {
        return false;
      }

      books = nextBooks;
      persist();
      return true;
    },

    isPersistent() {
      return persistent;
    },

    didRecover() {
      return initial.recovered;
    },
  };
}
