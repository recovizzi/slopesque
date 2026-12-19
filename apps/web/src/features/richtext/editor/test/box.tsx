// Test helpers of the writing box (DocBox's tests): a book's look, a page of text, and a DocBox mounted with the book
// profile, a room that offers nothing, the bar in an `aside` of the page, a draft kept in memory and a handle.
import { render, screen } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { createRef } from 'react';
import type { BookDoc } from '@slopesque/shared';
import { DocBox, type DocBoxHandle, type DocBoxProps } from '../DocBox';
import type { BookDraft } from '../../model';
import { BOOK_PARTS, type DocProfile } from '../profile';

export const BOOK: DocProfile<'book'> = {
  dialect: 'book',
  parts: BOOK_PARTS,
  upload: null,
  mentions: { specials: false },
};
export const ROOM = {
  emoji: [],
  stickers: [],
  online: true,
  mentions: () => [],
  upload: () => Promise.reject(new Error('no upload')),
  fail: () => {},
};
/** A book's look, its text in `ink` (the colour is the test's: it asserts it). */
const lookOf = (ink: string) =>
  ({ font: { kind: 'builtin', key: 'lora' }, size: 14, color: ink, leading: 1.3, ptPx: 300 / 72 }) as const;

/** A book's page of one paragraph. */
export const page = (text: string): BookDoc => ({
  v: 1,
  dialect: 'book',
  content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [{ type: 'text', text, marks: [] }] }],
});

/** The box's Tiptap editor, which keeps itself on its element. */
export const tiptap = () =>
  (screen.getByRole('textbox', { name: 'Texte de la page' }) as HTMLElement & { editor?: Editor }).editor!;

/** A DocBox over `doc`, its text in `ink`, its props overridden by `over`; `kept` lists the drafts the box kept. */
export function mountBox(doc: BookDoc, ink: string, over: Partial<DocBoxProps> = {}) {
  const tools = render(<aside />).container.firstElementChild as HTMLElement;
  const kept: BookDraft[] = [];
  let now: BookDraft = { doc, pictures: {} };
  const draft = { get: () => now, set: (d: BookDraft) => void kept.push((now = d)) };
  const handle = createRef<DocBoxHandle<BookDraft>>();
  const view = render(
    <DocBox
      profile={BOOK}
      draft={draft}
      room={ROOM}
      tools={tools}
      look={lookOf(ink)}
      box={{ w: 600, h: 400, valign: 'top' }}
      fit={false}
      label="Texte de la page"
      handle={handle}
      {...over}
    />,
  );
  return { tools, kept, handle, view };
}
