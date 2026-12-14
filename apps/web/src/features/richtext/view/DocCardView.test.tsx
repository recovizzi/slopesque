// @vitest-environment happy-dom
// A document's card, presentational (openspec add-proposals-app, design decision 2): the host's head and actions
// around the document's first lines (no media, no separator, 4 at most) and the thumbnail of its first picture; marked
// when it begins with a table; nothing of the body when the document has neither text nor picture; a run in a bundled
// font shown in it.
import type { DocPicture, RichDoc } from '@slopesque/shared';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

vi.mock('../../draw/editor/fonts', async orig => ({
  ...(await orig<typeof import('../../draw/editor/fonts')>()),
  loadFonts: () => Promise.resolve(),
}));

const { DocCardView } = await import('./DocCardView');

const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const c: import('./DocInline').DocContext = { members: new Map(), me: 'lea', custom: [], mine: true, participants: [] };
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

test('a list’s card: the thumbnail its host gives (none, or one), the title and text open it by click and keys', () => {
  const doc = { v: 1, title: 'Tapis', content: [p('Un')] } as RichDoc;
  const opened: string[] = [];
  const render1 = (thumb: { src: string; moving: boolean } | null) =>
    render(
      <DocCardView
        head={<span>tête</span>}
        doc={doc}
        pictures={{}}
        c={c}
        actions={<span>pied</span>}
        thumb={thumb}
        className="la-liste"
        open={{ title: <strong>Tapis</strong>, label: 'Lire Tapis', onOpen: () => opened.push('open') }}
      />,
    ).container.querySelector('.rt-card')!;
  const el = render1({ src: 'https://x/t.webp', moving: false });
  expect(el.classList.contains('la-liste')).toBe(true);
  expect(el.querySelector('img.rt-thumb')!.getAttribute('src')).toBe('https://x/t.webp');
  const area = el.querySelector<HTMLElement>('.rt-card-open')!;
  expect(area.getAttribute('role')).toBe('button');
  expect(area.getAttribute('aria-label')).toBe('Lire Tapis');
  expect(area.textContent).toContain('Tapis');
  area.click();
  fireEvent.keyDown(area, { key: 'Enter' });
  fireEvent.keyDown(area, { key: ' ' });
  fireEvent.keyDown(area, { key: 'a' });
  expect(opened).toHaveLength(3);
  cleanup();
  expect(render1(null).querySelector('.rt-thumb')).toBeNull(); // given none: not made from the document
});

test('its « @activity » marks a participant frozen for it, never its author named first', () => {
  const doc: RichDoc = {
    v: 1,
    title: 'À vous',
    content: [
      {
        type: 'paragraph',
        attrs: { align: null },
        content: [{ type: 'mention', attrs: { id: 'activity', label: 'activity' } }],
      },
    ],
  };
  const marked = (me: string) => {
    const { container } = render(
      <DocCardView
        head={null}
        doc={doc}
        pictures={{}}
        c={{ ...c, me, mine: me === 'lea', participants: ['lea', 'hugo'] }}
        actions={null}
      />,
    );
    const mention = container.querySelector('.msg-mention');
    cleanup();
    return [!!mention, !!mention?.classList.contains('is-me')];
  };
  expect(marked('lea')).toEqual([true, false]); // the author
  expect(marked('hugo')).toEqual([true, true]);
  expect(marked('zoe')).toEqual([true, false]);
});

test('a run in a bundled font, in its font', () => {
  const doc: RichDoc = {
    v: 1,
    title: '',
    content: [
      {
        type: 'paragraph',
        attrs: { align: null },
        content: [{ type: 'text', text: 'Manuscrit', marks: [{ type: 'font', attrs: { key: 'caveat' } }] }],
      },
    ],
  };
  const run = card(doc, {}).querySelector<HTMLElement>('span.rt-font')!;
  expect(run.textContent).toBe('Manuscrit');
  expect(run.style.fontFamily).toContain('Caveat');
});
