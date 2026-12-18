// @vitest-environment happy-dom
// A book's colours and caret in the writing box (openspec: add-book-app, « Boîte d'écriture »): the colour buttons show
// the colour at the caret (the document's own by default, the run's once chosen; the highlight's, or its frame alone)
// and keep saying what they are; their window is on the theme's surface (the glass tone's from a glass bar); the box
// draws its own caret, 2 px on the screen at the page's zoom, in the text's colour, only while the text has the focus
// and nothing is selected.
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Editor } from '@tiptap/core';
import type { BookDoc } from '@slopesque/shared';
import { afterEach, describe, expect, test, vi } from 'vitest';

vi.mock('../fonts', async orig => ({
  ...(await orig<typeof import('../fonts')>()),
  useFonts: () => {},
  loadBundledFonts: () => Promise.resolve(),
}));

import { DocBox } from './DocBox';
import { BOOK_PARTS } from './profile';
import { setRun } from './styles';

type BookDraft = import('../model').BookDraft;

const ROOM = {
  emoji: [],
  stickers: [],
  online: true,
  mentions: () => [],
  upload: () => Promise.reject(new Error('no upload')),
  fail: () => {},
};
const LOOK = {
  font: { kind: 'builtin', key: 'lora' },
  size: 14,
  color: '#222222',
  leading: 1.3,
  ptPx: 300 / 72,
} as const;
const DOC: BookDoc = {
  v: 1,
  dialect: 'book',
  content: [
    {
      type: 'paragraph',
      attrs: { align: null, leading: null },
      content: [{ type: 'text', text: 'Il était une fois', marks: [] }],
    },
  ],
};

function mount(tone?: 'glass') {
  const tools = document.body.appendChild(document.createElement('aside'));
  let now: BookDraft = { doc: DOC, pictures: {} };
  const store = { get: () => now, set: (d: BookDraft) => void (now = d) };
  const view = render(
    <DocBox
      profile={{ dialect: 'book', parts: BOOK_PARTS, upload: null, mentions: { specials: false } }}
      draft={store}
      room={ROOM}
      tools={tools}
      tone={tone}
      look={LOOK}
      box={{ w: 600, h: 400, valign: 'top' }}
      fit={false}
      palette={['#aa3300', '#0055ff']}
      zoom={0.5}
    />,
  );
  return { tools: within(tools), view };
}
const tiptap = () =>
  (screen.getByRole('textbox', { name: 'Texte de la page' }) as HTMLElement & { editor?: Editor }).editor!;
const bar = (button: HTMLElement) => button.querySelector<HTMLElement>('.icon-btn-swatch')!;
const swatch = (button: HTMLElement) => bar(button).style.getPropertyValue('--icon-btn-swatch');

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('the colour buttons', () => {
  test('their icons show the colour at the caret, their names say what they are', async () => {
    const { tools } = mount();
    const colour = tools.getByRole('button', { name: 'Couleur du texte' });
    const highlight = tools.getByRole('button', { name: 'Surligner' });
    expect(swatch(colour)).toBe('#222222'); // the document's own
    expect(swatch(highlight)).toBe('transparent'); // none: its frame alone
    act(() => void tiptap().commands.selectAll());
    await userEvent.click(colour);
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Couleur du texte' })).getByRole('button', { name: '#aa3300' }),
    );
    await userEvent.click(highlight);
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Surligner' })).getByRole('button', { name: '#0055ff' }),
    );
    expect(swatch(tools.getByRole('button', { name: 'Couleur du texte' }))).toBe('#aa3300');
    expect(swatch(tools.getByRole('button', { name: 'Surligner' }))).toBe('#0055ff');
    // back to the document's own colour: its bar too
    await userEvent.click(tools.getByRole('button', { name: 'Couleur du texte' }));
    await userEvent.click(screen.getByRole('button', { name: 'Par défaut' }));
    expect(swatch(tools.getByRole('button', { name: 'Couleur du texte' }))).toBe('#222222');
  });

  test("their window on the theme's surface; from a glass bar, the glass tone's", async () => {
    const { tools, view } = mount();
    await userEvent.click(tools.getByRole('button', { name: 'Couleur du texte' }));
    expect(screen.getByRole('dialog', { name: 'Couleur du texte' }).className).toBe('pop pop-surface rt-colour');
    view.unmount();
    document.body.replaceChildren();
    const glass = mount('glass');
    await userEvent.click(glass.tools.getByRole('button', { name: 'Surligner' }));
    expect(screen.getByRole('dialog', { name: 'Surligner' }).className).toBe('pop pop-surface glass-tone rt-colour');
  });
});

describe("the box's caret", () => {
  /** The box seen on the screen at its zoom (0.5), its top left corner at (100, 50); the caret where the editor says;
   *  the text's focus set by `focused` (happy-dom gives none to a contenteditable). */
  function screenAt(view: ReturnType<typeof mount>['view']) {
    const frame = view.container.querySelector<HTMLElement>('.rt-caret-frame')!;
    Object.defineProperty(frame, 'offsetWidth', { value: 600 });
    Object.defineProperty(frame, 'offsetHeight', { value: 400 });
    const [o, x, y] = frame.querySelectorAll('.rt-caret-at');
    const at = new Map([
      [o, [100, 50]],
      [x, [400, 50]],
      [y, [100, 250]],
    ]);
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const p = at.get(this);
      return p ? new DOMRect(p[0], p[1], 0, 0) : real.call(this);
    });
    // the browser's caret unmeasured (an empty list): the editor's measure
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(() => document.createElement('i').getClientRects());
    const { view: pm } = tiptap();
    vi.spyOn(pm, 'coordsAtPos').mockReturnValue({ left: 160, right: 160, top: 70, bottom: 80 });
    /** The focus given or taken (as the editor's focus events say it), then a step of the editor: the caret at the end. */
    const focused = (on: boolean) =>
      act(() => {
        tiptap().isFocused = on;
        tiptap().commands.setTextSelection(tiptap().state.doc.content.size - 1);
      });
    return { caret: frame.querySelector<HTMLElement>('.rt-caret')!, focused };
  }

  test('drawn while the text has the focus: 2 px on the screen at the zoom, in the colour at the caret', () => {
    const { view } = mount();
    const { caret, focused } = screenAt(view);
    focused(false);
    expect(caret.hidden).toBe(true);
    focused(true);
    expect(caret.hidden).toBe(false);
    expect([caret.style.left, caret.style.top, caret.style.width, caret.style.height]).toEqual([
      '118px',
      '40px',
      '4px',
      '20px',
    ]);
    // a colour chosen for what comes next: the caret takes it
    act(() => void setRun(tiptap(), 'color', '#aa3300', false));
    expect(caret.style.color).toBe('#aa3300');
  });

  test('not drawn over a selection, nor once the text lets the focus go', () => {
    const { view } = mount();
    const { caret, focused } = screenAt(view);
    focused(true);
    expect(caret.hidden).toBe(false);
    act(() => void tiptap().commands.selectAll());
    expect(caret.hidden).toBe(true);
    focused(true);
    expect(caret.hidden).toBe(false);
    focused(false);
    expect(caret.hidden).toBe(true);
  });
});
