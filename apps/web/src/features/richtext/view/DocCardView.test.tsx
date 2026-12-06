// @vitest-environment happy-dom
// A document's card, presentational (openspec add-proposals-app, design decision 2): the host's head and actions
// around the document's first lines (no media, no separator, 4 at most) and the thumbnail of its first picture; marked
// when it begins with a table; nothing of the body when the document has neither text nor picture.
import type { DocPicture, RichDoc } from '@slopesque/shared';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { DocCardView } from './DocCardView';
import type { DocContext } from './DocInline';

const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const c: DocContext = { members: new Map(), me: 'lea', custom: [], mine: true, participants: [] };
const p = (text: string) => ({
  type: 'paragraph' as const,
  attrs: { align: null },
  content: [{ type: 'text' as const, text, marks: [] }],
});
const media = { type: 'media', attrs: { kind: 'image', ref: PIC, gif: null, size: 'm', align: 'left', caption: null } };
const pictures: Record<string, DocPicture | null> = {
  [PIC]: { src: 'https://x/p.webp', full: null, w: 640, h: 400, animated: false },
};
const card = (doc: RichDoc, pics = pictures) =>
  render(
    <DocCardView
      head={<strong className="head-mark">Des tapis au choix</strong>}
      doc={doc}
      pictures={pics}
      c={c}
      actions={<span className="action-mark">Lire</span>}
    />,
  ).container.querySelector('.rt-card')!;

afterEach(cleanup);

test('the head and the actions of its host, the first lines, the thumbnail', () => {
  const doc = {
    v: 1,
    title: 'Tapis',
    content: [media, p('Un'), { type: 'horizontalRule' }, p('Deux'), p('Trois'), p('Quatre'), p('Cinq')],
  } as RichDoc;
  const el = card(doc);
  expect(el.querySelector('.rt-card-head .head-mark')!.textContent).toBe('Des tapis au choix');
  expect(el.querySelector('.rt-card-actions .action-mark')).toBeTruthy();
  const text = el.querySelector('.rt-card-text')!.textContent;
  expect(text).toContain('Quatre');
  expect(text).not.toContain('Cinq');
  expect(el.querySelector('img.rt-thumb')!.getAttribute('src')).toBe('https://x/p.webp');
  expect(el.classList.contains('has-table')).toBe(false);
});

test('a table marks it; neither text nor picture: no body', () => {
  const cell = { type: 'tableCell', attrs: { colspan: 1, rowspan: 1, align: null, valign: null }, content: [p('12')] };
  const table = { type: 'table', content: [{ type: 'tableRow', content: [cell] }] };
  expect(card({ v: 1, title: 'Scores', content: [table] } as RichDoc).classList.contains('has-table')).toBe(true);
  cleanup();
  const gone = card({ v: 1, title: 'Vide', content: [media] } as RichDoc, {});
  expect(gone.querySelector('.rt-card-body')).toBeNull();
  expect(gone.querySelector('.rt-card-actions .action-mark')).toBeTruthy();
});
