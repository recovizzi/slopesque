// @vitest-environment happy-dom
// A book's text rendered by React (openspec: add-book-app, « Boîte d'écriture », T-157, T-158b): in its box at the
// fitting's scale, with the same elements, classes and styles as the writing box's (Tiptap), so its picture is what
// was written; an empty line keeps its height; a picture gone shows as gone.
import { render } from '@testing-library/react';
import type { BookDoc } from '@slopesque/shared';
import { describe, expect, test, vi } from 'vitest';

vi.mock('../../draw/editor/fonts', async orig => ({
  ...(await orig<typeof import('../../draw/editor/fonts')>()),
  loadFonts: () => Promise.resolve(),
}));

const { BookDocView } = await import('./BookDocView');
const { DocBox } = await import('../editor/DocBox');
const { BOOK_PARTS } = await import('../editor/profile');

const REF = 'b'.repeat(64);
/** The editor's own marks on its nodes (its placeholder, its trailing break). */
const EDITOR_ONLY = new Set(['is-editor-empty', 'is-empty', 'ProseMirror-trailingBreak']);
const LOOK = {
  font: { kind: 'book', family: 'Ma Police' },
  size: 12,
  color: '#101010',
  leading: 1.4,
  ptPx: 2,
} as const;
const BOX = { w: 300, h: 200, valign: 'bottom' } as const;
const DOC: BookDoc = {
  v: 1,
  dialect: 'book',
  content: [
    {
      type: 'heading',
      attrs: { level: 1, align: 'center', leading: null },
      content: [{ type: 'text', text: 'Le loup', marks: [] }],
    },
    {
      type: 'paragraph',
      attrs: { align: 'justify', leading: 1.8 },
      content: [
        { type: 'text', text: 'Il ', marks: [{ type: 'bold' }] },
        {
          type: 'text',
          text: 'était',
          marks: [
            { type: 'textStyle', attrs: { color: '#aa3300', font: { kind: 'builtin', key: 'caveat' }, size: 20 } },
          ],
        },
        { type: 'text', text: ' là', marks: [{ type: 'highlight', attrs: { color: '#ffee00' } }] },
      ],
    },
    { type: 'paragraph', attrs: { align: null, leading: null }, content: [] },
  ],
};

describe('BookDocView', () => {
  test('its box, the look and the scale on it', () => {
    const { container } = render(<BookDocView doc={DOC} pictures={{}} look={LOOK} box={BOX} scale={0.42} />);
    const box = container.querySelector<HTMLElement>('.rt-box')!;
    expect(box.className).toBe('rt-box is-bottom');
    expect(box.style.getPropertyValue('--book-font')).toBe("'Ma Police'");
    expect(box.style.getPropertyValue('--book-pt')).toBe('2px');
    expect(box.style.getPropertyValue('--book-leading')).toBe('1.4');
    const doc = box.querySelector<HTMLElement>('.rt-doc.rt-book')!;
    expect(doc.style.getPropertyValue('--book-scale')).toBe('0.42');
  });

  test("the same elements, classes and styles as the writing box's", () => {
    const view = render(<BookDocView doc={DOC} pictures={{}} look={LOOK} box={BOX} />);
    const box = render(
      <DocBox
        profile={{ dialect: 'book', parts: BOOK_PARTS, upload: null, mentions: { specials: false } }}
        draft={{ get: () => ({ doc: DOC, pictures: {} }), set: () => {} }}
        room={{
          emoji: [],
          stickers: [],
          online: true,
          mentions: () => [],
          upload: () => Promise.reject(),
          fail: () => {},
        }}
        tools={null}
        look={LOOK}
        box={BOX}
        fit={false}
      />,
    );
    const shape = (root: Element) =>
      [...root.querySelectorAll('.rt-book *')]
        .filter(e => !e.matches('img.ProseMirror-separator'))
        .map(e =>
          [
            e.tagName,
            [...e.classList].filter(c => !EDITOR_ONLY.has(c)).join(' '),
            (e as HTMLElement).style.cssText,
          ].join(' '),
        );
    const written = shape(box.container);
    expect(shape(view.container)).toEqual(written);
    expect(shape(view.container)).toEqual([
      'H1 rt-h align-center ',
      'P rt-p align-justify line-height: 1.8;',
      'STRONG  ',
      expect.stringMatching(
        /^SPAN {2}color: #aa3300; font-family: .*Caveat.*; font-size: calc\(var\(--book-pt\) \* 20/,
      ),
      'MARK rt-hl background-color: #ffee00;',
      'P rt-p ',
      'BR  ',
    ]);
  });

  test('a picture, and one gone', () => {
    const doc: BookDoc = {
      v: 1,
      dialect: 'book',
      content: [
        { type: 'media', attrs: { kind: 'image', ref: REF, size: 's', align: 'right', caption: 'Un chat' } },
        { type: 'media', attrs: { kind: 'image', ref: 'c'.repeat(64), size: 'm', align: 'left', caption: null } },
      ],
    };
    const pictures = { [REF]: { src: 'blob:chat', full: null, w: 40, h: 30, animated: false } };
    const { container } = render(<BookDocView doc={doc} pictures={pictures} look={LOOK} box={BOX} />);
    const [one, two] = container.querySelectorAll('figure');
    expect(one!.className).toBe('rt-media is-image size-s align-right');
    expect(one!.querySelector('img')!.getAttribute('src')).toBe('blob:chat');
    expect(one!.querySelector('figcaption')!.textContent).toBe('Un chat');
    expect(two!.textContent).toContain('Image');
  });
});
