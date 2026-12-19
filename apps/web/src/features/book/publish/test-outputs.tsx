// The publication's component tests: a book in memory in « Terminer » on its session alone (../finish/test-support.tsx),
// « 2 · Sorties », then « Publier en ligne »; the panel connected to a server that publishes (its `hello.books`), my
// account signed in.
import type { BookWithPages } from '@slopesque/book';
import type { BookHosting, BookOnline } from '@slopesque/shared';
import { within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useStore } from '../../../app/store';
import { account } from '../../../testing/room';
import { openFinish, toOutputs } from '../finish/test-support';
import type { BookStore } from '../storage';
import { ORIGIN } from './test-support';

const MB = 1024 * 1024;
const DAY = 86_400_000;

export const HOSTING: BookHosting = { origin: ORIGIN, lifetimeDays: 30, maxBytes: 60 * MB, bookLimit: 5 };

/** Connected, signed in, to a server that publishes books. */
export const connected = (over: Partial<{ books: BookHosting | null }> = {}) =>
  useStore.setState({ conn: 'ok', account: account(), books: HOSTING, clockSkew: 0, toasts: [], ...over });

/** A book of mine online, as `book:list` gives it. */
export const onlineBook = (over: Partial<BookOnline> = {}): BookOnline => ({
  bookId: '11111111-2222-4333-8444-555555555555',
  name: 'la-foret-bleue',
  title: 'La forêt bleue',
  url: `${ORIGIN}/la-foret-bleue/`,
  bytes: 12 * MB,
  publishedAt: Date.now() - DAY,
  expiresAt: Date.now() + 29 * DAY,
  buildHash: 'c'.repeat(64),
  ...over,
});

/** « Terminer » open on its outputs. */
export async function openOutputs(store: BookStore, b: BookWithPages) {
  const { win } = await openFinish(b, { store });
  await toOutputs(win);
  return win;
}

/** « Publier en ligne » open: its region. */
export async function openPublish(store: BookStore, b: BookWithPages) {
  const win = await openOutputs(store, b);
  await userEvent.click(within(win).getByRole('button', { name: /Publier en ligne/ }));
  return within(win).getByRole('region', { name: 'Publier en ligne' });
}
