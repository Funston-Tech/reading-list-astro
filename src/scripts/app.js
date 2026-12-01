import { createBookStore, STATUSES } from './library.js';

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const store = createBookStore(browserStorage());
const form = document.querySelector('#book-form');
const formHeading = document.querySelector('#form-heading');
const titleInput = document.querySelector('#book-title');
const authorInput = document.querySelector('#book-author');
const statusInput = document.querySelector('#book-status');
const submitButton = document.querySelector('#submit-book');
const cancelEditButton = document.querySelector('#cancel-edit');
const formError = document.querySelector('#form-error');
const bookList = document.querySelector('#book-list');
const bookTemplate = document.querySelector('#book-template');
const emptyState = document.querySelector('#empty-state');
const bookCount = document.querySelector('#book-count');
const announcement = document.querySelector('#announcement');
const storageNotice = document.querySelector('#storage-notice');
const recoveryNotice = document.querySelector('#recovery-notice');

let editingId = null;

function statusLabel(status) {
  return STATUSES.find((option) => option.value === status)?.label ?? status;
}

function announce(message) {
  announcement.textContent = message;
}

function updateStorageNotice() {
  storageNotice.hidden = store.isPersistent();
}

function resetEditor() {
  form.reset();
  editingId = null;
  formHeading.textContent = 'Add a book';
  submitButton.textContent = 'Add book';
  cancelEditButton.hidden = true;
  formError.hidden = true;
}

function startEditing(id) {
  const book = store.getBooks().find((candidate) => candidate.id === id);
  if (!book) {
    return;
  }

  editingId = id;
  titleInput.value = book.title;
  authorInput.value = book.author;
  statusInput.value = book.status;
  formHeading.textContent = 'Edit book';
  submitButton.textContent = 'Save changes';
  cancelEditButton.hidden = false;
  formError.hidden = true;
  titleInput.focus();
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function focusStatus(id) {
  const item = [...bookList.children].find((candidate) => candidate.dataset.bookId === id);
  item?.querySelector('[data-field="status"]')?.focus();
}

function removeBook(id) {
  const book = store.getBooks().find((candidate) => candidate.id === id);
  if (!book || !window.confirm(`Remove “${book.title}” from your reading list?`)) {
    return;
  }

  store.removeBook(id);
  if (editingId === id) {
    resetEditor();
  }
  render();
  announce(`${book.title} was removed.`);
}

function render() {
  const books = store.getBooks();
  const fragment = document.createDocumentFragment();

  for (const book of books) {
    const item = bookTemplate.content.firstElementChild.cloneNode(true);
    item.dataset.bookId = book.id;

    const badge = item.querySelector('[data-field="status-badge"]');
    badge.textContent = statusLabel(book.status);
    badge.classList.add(`status-${book.status}`);
    item.querySelector('[data-field="title"]').textContent = book.title;
    item.querySelector('[data-field="author"]').textContent = book.author;

    const statusSelect = item.querySelector('[data-field="status"]');
    statusSelect.value = book.status;
    statusSelect.setAttribute('aria-label', `Status for ${book.title}`);
    statusSelect.addEventListener('change', (event) => {
      const nextStatus = event.currentTarget.value;
      store.setStatus(book.id, nextStatus);
      render();
      focusStatus(book.id);
      announce(`${book.title} moved to ${statusLabel(nextStatus)}.`);
    });

    const editButton = item.querySelector('[data-action="edit"]');
    editButton.setAttribute('aria-label', `Edit ${book.title}`);
    editButton.addEventListener('click', () => startEditing(book.id));

    const removeButton = item.querySelector('[data-action="remove"]');
    removeButton.setAttribute('aria-label', `Remove ${book.title}`);
    removeButton.addEventListener('click', () => removeBook(book.id));

    fragment.append(item);
  }

  bookList.replaceChildren(fragment);
  bookList.hidden = books.length === 0;
  emptyState.hidden = books.length !== 0;
  bookCount.textContent = `${books.length} ${books.length === 1 ? 'book' : 'books'}`;

  for (const status of STATUSES) {
    const count = books.filter((book) => book.status === status.value).length;
    document.querySelector(`#${status.value}-count`).textContent = count;
  }

  updateStorageNotice();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const details = {
    title: titleInput.value,
    author: authorInput.value,
    status: statusInput.value,
  };

  try {
    const message = editingId
      ? `${store.updateBook(editingId, details).title} was updated.`
      : `${store.addBook(details).title} was added.`;
    resetEditor();
    render();
    announce(message);
    titleInput.focus();
  } catch (error) {
    formError.textContent = error instanceof Error ? error.message : 'The book could not be saved.';
    formError.hidden = false;
  }
});

cancelEditButton.addEventListener('click', () => {
  resetEditor();
  titleInput.focus();
});

recoveryNotice.hidden = !store.didRecover();
render();
