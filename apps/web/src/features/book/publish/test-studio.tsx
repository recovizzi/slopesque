// The publication's component tests: a book in memory opened in the studio, « Terminer », « 2 · Sorties », then
// « Publier en ligne »; the panel connected to a server that publishes (its `hello.books`), my account signed in.
import type { BookWithPages } from '@slopesque/book';
import type { BookHosting, BookOnline } from '@slopesque/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useStore } from '../../../app/store';
import type { FrameLayout } from '../../../design';
import { account } from '../../../testing/room';
import type { BookStore } from '../storage';
import { Studio, type StudioProps } from '../studio/Studio';
import { ORIGIN } from './test-support';
import { thumbsCaughtUp } from '../studio/test-support';

/** « Terminer » shown (its chunk loaded before: test-chunks.ts), on a busy machine. */
const LAZY_WINDOW = 8000;

const MB = 1024 * 1024;
const DAY = 86_400_000;
const WIDE: FrameLayout = { width: 'wide', low: false };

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

/** The drawing editor's engine the tests give (the draw editor's fake: a test imports it). */
export type Kit = NonNullable<StudioProps['kit']>;

/** « Terminer » open on its outputs. */
export async function openOutputs(store: BookStore, b: BookWithPages, kit: Kit) {
  await store.create(b);
  render(<Studio store={store} id={b.book.id} onBack={() => {}} kit={kit} layout={WIDE} />);
  await screen.findByRole('navigation', { name: 'Pages' });
  await thumbsCaughtUp();
  const bar = screen.getByRole('region', { name: 'Ma Petite Histoire' });
  await userEvent.click(within(bar).getByRole('button', { name: /Terminer/ }));
  const win = await screen.findByRole('dialog', { name: /^Terminer/ }, { timeout: LAZY_WINDOW });
  await userEvent.click(within(win).getByRole('button', { name: 'Suivant' }));
  return win;
}

/** « Publier en ligne » open: its region. */
export async function openPublish(store: BookStore, b: BookWithPages, kit: Kit) {
  const win = await openOutputs(store, b, kit);
  await userEvent.click(within(win).getByRole('button', { name: /Publier en ligne/ }));
  return within(win).getByRole('region', { name: 'Publier en ligne' });
}
