// For the tests of « Terminer » and its outputs: a book in memory opened on a session alone (../session/live.ts
// `createSession`: its state, its writing; no studio, no editor), the window rendered over it as the studio renders
// it — « Fermer » takes it away —, and everything let go after the test (`closeFinishes`).
import type { BookWithPages } from '@slopesque/book';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { BookRenders } from '../render';
import { bookAssets } from '../session/assets';
import { createSession } from '../session/live';
import type { Session } from '../session/types';
import { MemoryBooks, type BookStore } from '../storage';
import { Finish, type FinishProps } from './Finish';

export interface OpenFinish {
  /** The store the book is kept in (a new one in memory when none is given). */
  store?: BookStore;
  /** The output open first (none: the presentation). */
  output?: FinishProps['output'];
  onPage?: FinishProps['onPage'];
}

export interface Finishing {
  store: BookStore;
  session: Session;
  /** The window (the dialog « Terminer … »). */
  win: HTMLElement;
}

const opened: (() => Promise<void>)[] = [];
let n = 0;

/** « Terminer » open over the book `b`, put in the store first. */
export async function openFinish(b: BookWithPages, o: OpenFinish = {}): Promise<Finishing> {
  const store = o.store ?? MemoryBooks.open(`http://s|finish-${++n}`);
  const id = b.book.id;
  await store.create(b);
  const book = await store.open(id);
  if (!book.ok) throw new Error(book.issues.join('; '));
  const session = createSession({ store, book: book.book, writable: book.writable, thumbs: book.thumbs, delay: 0 });
  const { writable } = book;
  const renders = new BookRenders(store, id, book.book);
  const assets = bookAssets(store, id);
  opened.push(async () => {
    await session.saver.flush();
    session.saver.dispose();
    renders.dispose();
    assets.release();
    store.close(id);
  });
  function Shown() {
    const [open, setOpen] = useState(true);
    if (!open) return null;
    return (
      <Finish
        session={session}
        store={store}
        assets={assets}
        renders={renders}
        writable={writable}
        {...(o.output && { output: o.output })}
        onClose={() => setOpen(false)}
        onPage={o.onPage ?? (() => setOpen(false))}
      />
    );
  }
  render(<Shown />);
  return { store, session, win: screen.getByRole('dialog', { name: /^Terminer/ }) };
}

/** The windows' sessions written and let go (afterEach, after `cleanup()`). */
export const closeFinishes = () => Promise.all(opened.splice(0).map(close => close()));

/** « 2 · Sorties » shown (« Suivant »). */
export const toOutputs = (win: HTMLElement) => userEvent.click(within(win).getByRole('button', { name: 'Suivant' }));

/** An output's row in the list. */
export const outputRow = (win: HTMLElement, name: RegExp) => within(win).getByRole('button', { name });
