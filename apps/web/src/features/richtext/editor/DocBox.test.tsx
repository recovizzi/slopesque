// @vitest-environment happy-dom
// The writing box (openspec: add-book-app, « Boîte d'écriture », « Éditeur réutilisable par profil »): the text in its
// box (its size, its place, the book's look), the bar in the host's container — the Texte riche app's, with a book's
// parts: « Police » with the book's fonts, size, spacing, colour, highlight, justified, the text's place in its box;
// no Annuler / Rétablir, nothing of the room (GIF, sticker, emoji, mention, table, link, code) —, its history driven by
// the handle, each change said to the host, its fitting's scale said once it changes, its draft kept where the host
// says.
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Editor } from '@tiptap/core';
import { createRef } from 'react';
import { emptyBookDoc, type BookDoc } from '@slopesque/shared';
import { afterEach, describe, expect, test, vi } from 'vitest';

const loaded = vi.hoisted(() => new Set<string>());
vi.mock('../fonts', async orig => ({
  ...(await orig<typeof import('../fonts')>()),
  useFonts: (keys: readonly string[]) => keys.forEach(k => loaded.add(k)),
  loadBundledFonts: () => Promise.resolve(),
}));

const { DocBox } = await import('./DocBox');
const { BOOK_PARTS } = await import('./profile');
type BookDraft = import('../model').BookDraft;
type Handle = import('./DocBox').DocBoxHandle<BookDraft>;
type Profile = import('./profile').DocProfile<'book'>;

const BOOK: Profile = { dialect: 'book', parts: BOOK_PARTS, upload: null, mentions: { specials: false } };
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
const page = (text: string): BookDoc => ({
  v: 1,
  dialect: 'book',
  content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [{ type: 'text', text, marks: [] }] }],
});

function mount(
  doc: BookDoc = page('Il était une fois'),
  more: { onValign?: (v: string) => void; tone?: 'plain' | 'glass' } = {},
) {
  const tools = document.body.appendChild(document.createElement('aside'));
  const kept: BookDraft[] = [];
  let now: BookDraft = { doc, pictures: {} };
  const store = { get: () => now, set: (d: BookDraft) => void kept.push((now = d)) };
  const handle = createRef<Handle>(),
    onChange = vi.fn(),
    onFit = vi.fn();
  const view = render(
    <DocBox
      profile={BOOK}
      draft={store}
      room={ROOM}
      tools={tools}
      look={LOOK}
      box={{ w: 600, h: 400, valign: 'center' }}
      fit
      onFit={onFit}
      bookFonts={['Ma Police']}
      palette={['#aa3300', '#0055ff']}
      onValign={more.onValign}
      tone={more.tone}
      onChange={onChange}
      handle={handle}
      zoom={0.5}
    />,
  );
  return { tools, kept, handle, onChange, onFit, view };
}
const textbox = () => screen.getByRole('textbox', { name: 'Texte de la page' });
/** The box's Tiptap editor, which keeps itself on its element. */
const tiptap = () => (textbox() as HTMLElement & { editor?: Editor }).editor!;

afterEach(() => {
  document.body.replaceChildren();
});

describe('DocBox', () => {
  test("its text in its box, the book's look on it", () => {
    const { view } = mount();
    const box = view.container.querySelector<HTMLElement>('.rt-box')!;
    expect(box.className).toBe('rt-box is-center');
    expect(box.style.getPropertyValue('--rt-box-w')).toBe('600px');
    expect(box.style.getPropertyValue('--rt-box-h')).toBe('400px');
    expect(box.style.getPropertyValue('--book-size')).toBe('14');
    expect(box.style.getPropertyValue('--book-color')).toBe('#222222');
    expect(box.style.getPropertyValue('--rt-box-zoom')).toBe('0.5');
    expect(textbox().className).toContain('rt-doc rt-editor rt-book');
    expect(textbox().textContent).toBe('Il était une fois');
  });

  test("its bar in the host's container: a book's tools, no history, nothing of the room", async () => {
    const { tools, view } = mount();
    const bar = within(tools);
    expect(view.container.querySelector('.rt-tools')).toBeNull();
    for (const name of ['Style du paragraphe', 'Police', 'Alignement', 'Couleur du texte', 'Surligner', 'Insérer'])
      expect(bar.getByRole('button', { name })).toBeTruthy();
    expect(bar.queryByRole('button', { name: /Annuler/ })).toBeNull();
    expect(bar.queryByRole('button', { name: /Rétablir/ })).toBeNull();
    expect(bar.queryByRole('button', { name: /Lien/ })).toBeNull();
    expect(bar.queryByRole('button', { name: /Code/ })).toBeNull();
    expect(bar.queryByRole('button', { name: /Tableau/ })).toBeNull();
    await userEvent.click(bar.getByRole('button', { name: 'Insérer' }));
    expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Image']);
  });

  test("« Police »: the document's own, the bundled fonts, the book's own; a run set in one", async () => {
    const { tools, handle } = mount();
    act(() => void tiptap().commands.selectAll());
    await userEvent.click(within(tools).getByRole('button', { name: 'Police' }));
    const items = screen.getAllByRole('menuitemradio').map(i => i.textContent);
    expect(items[0]).toBe('Par défaut');
    expect(items).toContain('Caveat');
    expect(items.at(-1)).toBe('Ma Police');
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Ma Police' }));
    expect(handle.current!.final().doc.content[0]).toMatchObject({
      content: [{ marks: [{ type: 'textStyle', attrs: { font: { kind: 'book', family: 'Ma Police' } } }] }],
    });
    expect(textbox().querySelector('span[data-font]')?.textContent).toBe('Il était une fois');
  });

  test('the colour and the highlight: the default, the palette', async () => {
    const { tools, handle } = mount();
    act(() => void tiptap().commands.selectAll());
    await userEvent.click(within(tools).getByRole('button', { name: 'Couleur du texte' }));
    const win = screen.getByRole('dialog', { name: 'Couleur du texte' });
    expect(within(win).getByRole('button', { name: 'Par défaut' })).toBeTruthy();
    await userEvent.click(within(win).getByRole('button', { name: '#aa3300' }));
    await userEvent.click(within(tools).getByRole('button', { name: 'Surligner' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Surligner' })).getByRole('button', { name: '#0055ff' }),
    );
    expect(handle.current!.final().doc.content[0]).toMatchObject({
      content: [
        {
          marks: expect.arrayContaining([
            { type: 'textStyle', attrs: { color: '#aa3300', font: null, size: null } },
            { type: 'highlight', attrs: { color: '#0055ff' } },
          ]),
        },
      ],
    });
  });

  test("the alignment, justified too, and beside it the same kind of button: the text's place in its box", async () => {
    const onValign = vi.fn();
    const { tools } = mount(page('x'), { onValign });
    const buttons = within(tools)
      .getAllByRole('button')
      .map(b => b.getAttribute('aria-label'));
    expect(buttons.indexOf('Alignement vertical')).toBe(buttons.indexOf('Alignement') + 1);
    await userEvent.click(within(tools).getByRole('button', { name: 'Alignement' }));
    expect(screen.getByRole('menuitemradio', { name: /Justifier/ })).toBeTruthy();
    expect(screen.queryByRole('menuitemradio', { name: /En bas/ })).toBeNull();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(within(tools).getByRole('button', { name: 'Alignement vertical' }));
    expect(screen.getByRole('menuitemradio', { name: /Au centre/ }).getAttribute('aria-checked')).toBe('true');
    await userEvent.click(screen.getByRole('menuitemradio', { name: /En bas/ }));
    expect(onValign).toHaveBeenCalledWith('bottom');
  });

  test('without its place chosen by the host, no vertical alignment', () => {
    const { tools } = mount(page('x'));
    expect(within(tools).getByRole('button', { name: 'Alignement' })).toBeTruthy();
    expect(within(tools).queryByRole('button', { name: 'Alignement vertical' })).toBeNull();
  });

  test('its history driven by the handle; each change said; the draft kept where the host says', () => {
    const { handle, onChange, kept } = mount(emptyBookDoc());
    vi.useFakeTimers();
    try {
      expect(handle.current!.can()).toEqual({ undo: false, redo: false });
      act(() => void tiptap().commands.insertContent('Bonjour'));
      expect(onChange).toHaveBeenCalled();
      expect(handle.current!.can().undo).toBe(true);
      expect(handle.current!.final().doc.content[0]).toMatchObject({ content: [{ text: 'Bonjour' }] });
      act(() => handle.current!.undo());
      expect(handle.current!.final().doc.content[0]).toMatchObject({ content: [] });
      expect(handle.current!.can()).toEqual({ undo: false, redo: true });
      act(() => handle.current!.redo());
      act(() => handle.current!.flush());
      expect(kept.at(-1)!.doc.content[0]).toMatchObject({ content: [{ text: 'Bonjour' }] });
    } finally {
      vi.useRealTimers();
    }
  });

  test("the fonts it shows loaded: the look's and the text's bundled ones", () => {
    loaded.clear();
    const doc = page('Il était');
    doc.content.push({
      type: 'paragraph',
      attrs: { align: null, leading: null },
      content: [
        {
          type: 'text',
          text: 'Manuscrit',
          marks: [{ type: 'textStyle', attrs: { color: null, font: { kind: 'builtin', key: 'caveat' }, size: null } }],
        },
      ],
    });
    mount(doc);
    expect([...loaded].sort()).toEqual(['caveat', 'lora']);
  });

  test('its fitting: the scale said once, set on the document', () => {
    const { onFit } = mount();
    expect(onFit).toHaveBeenCalledTimes(1);
    expect(onFit).toHaveBeenCalledWith(1);
    expect(textbox().style.getPropertyValue('--book-scale')).toBe('1');
  });

  test("in a host's glass interface, its bar wears the glass (and a menu opened from it, its colours)", async () => {
    const plain = mount();
    expect(plain.tools.querySelector('.rt-tools')!.classList.contains('glass')).toBe(false);
    plain.view.unmount();
    document.body.replaceChildren();
    const { tools } = mount(page('x'), { tone: 'glass' });
    expect(tools.querySelector('.rt-tools')!.classList.contains('glass')).toBe(true);
    await userEvent.click(within(tools).getByRole('button', { name: 'Alignement' }));
    expect(screen.getByRole('menu').closest('.glass')).not.toBeNull();
  });
});
