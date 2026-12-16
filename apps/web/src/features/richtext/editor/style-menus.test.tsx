// @vitest-environment happy-dom
// A book's size and line spacing in the bar (openspec: add-book-app, « Boîte d'écriture »): each menu shows the value
// now first, typed directly (a precise value within the book's bounds; Enter closes the menu), then the recommended
// values in a list; in a short panel « Plus d'outils » holds them as two settings whose rows show their value and open
// that same panel as a submenu, the blocks staying plain items.
import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Editor } from '@tiptap/core';
import { createRef } from 'react';
import type { BookDoc } from '@slopesque/shared';
import { afterEach, describe, expect, test, vi } from 'vitest';

const short = vi.hoisted(() => ({ on: false }));
vi.mock('../useShort', async orig => ({
  ...(await orig<typeof import('../useShort')>()),
  useShort: () => [short.on, () => {}],
}));

const { DocBox } = await import('./DocBox');
const { BOOK_PARTS } = await import('./profile');
type BookDraft = import('../model').BookDraft;
type Handle = import('./DocBox').DocBoxHandle<BookDraft>;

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
      content: [{ type: 'text', text: 'Il était', marks: [] }],
    },
  ],
};

function mount() {
  const tools = document.body.appendChild(document.createElement('aside'));
  let now: BookDraft = { doc: DOC, pictures: {} };
  const store = { get: () => now, set: (d: BookDraft) => void (now = d) };
  const handle = createRef<Handle>();
  render(
    <DocBox
      profile={{ dialect: 'book', parts: BOOK_PARTS, upload: null, mentions: { specials: false } }}
      draft={store}
      room={ROOM}
      tools={tools}
      look={LOOK}
      box={{ w: 600, h: 400, valign: 'top' }}
      fit={false}
      handle={handle}
    />,
  );
  const editor = (screen.getByRole('textbox', { name: 'Texte de la page' }) as HTMLElement & { editor?: Editor })
    .editor!;
  act(() => void editor.commands.selectAll());
  return { bar: within(tools), handle };
}
const first = (h: ReturnType<typeof mount>['handle']) => h.current!.final().doc.content[0];
const field = (name: string) => screen.getByRole('spinbutton', { name }) as HTMLInputElement;

afterEach(() => {
  short.on = false;
  document.body.replaceChildren();
});

describe('the size and the spacing in the bar', () => {
  test('« Taille du texte »: the size now typed first, then « Par défaut » and the sizes; Enter applies and closes', async () => {
    const { bar, handle } = mount();
    await userEvent.click(bar.getByRole('button', { name: 'Taille du texte' }));
    const size = field('Taille du texte, en points');
    expect(size.value).toBe('14');
    const items = screen.getAllByRole('menuitemradio');
    expect(items[0]).toHaveProperty('textContent', 'Par défaut');
    expect(items[0].getAttribute('aria-checked')).toBe('true');
    expect(items.map(i => i.textContent)).toContain('80 pt');
    expect(size.compareDocumentPosition(items[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.clear(size);
    await userEvent.type(size, '10,5{Enter}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(first(handle)).toMatchObject({ content: [{ marks: [{ type: 'textStyle', attrs: { size: 10.5 } }] }] });
    await userEvent.click(bar.getByRole('button', { name: 'Taille du texte' }));
    expect(field('Taille du texte, en points').value).toBe('10,5');
  });

  test('a size held to the book’s bounds', async () => {
    const { bar, handle } = mount();
    await userEvent.click(bar.getByRole('button', { name: 'Taille du texte' }));
    await userEvent.clear(field('Taille du texte, en points'));
    await userEvent.type(field('Taille du texte, en points'), '999{Enter}');
    expect(first(handle)).toMatchObject({ content: [{ marks: [{ attrs: { size: 400 } }] }] });
  });

  test('« Interligne »: the spacing now, stepped by the arrows; the list below', async () => {
    const { bar, handle } = mount();
    await userEvent.click(bar.getByRole('button', { name: 'Interligne' }));
    const leading = field('Interligne');
    expect(leading.value).toBe('1,3');
    leading.focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(first(handle)).toMatchObject({ attrs: { leading: 1.35 } });
    expect(document.activeElement).toBe(leading); // the value typed keeps the focus
    expect(screen.getByRole('menuitemradio', { name: '1,5' })).toBeTruthy();
  });

  test('a short panel: « Plus d’outils » — the blocks, then two settings that open their panel in its place', async () => {
    short.on = true;
    const { bar, handle } = mount();
    expect(bar.queryByRole('button', { name: 'Taille du texte' })).toBeNull();
    await userEvent.click(bar.getByRole('button', { name: 'Plus d’outils' }));
    const rows = [...document.querySelectorAll('.menu [role^="menuitem"]')].map(i => i.textContent);
    expect(rows).toEqual(['Citation> ', 'Séparateur---', 'Taille du texte14 pt', 'Interligne1,3']);
    const row = screen.getByRole('menuitem', { name: /Taille du texte/ });
    expect(row.getAttribute('aria-haspopup')).toBe('menu');
    await userEvent.click(row);
    expect(document.activeElement).toBe(field('Taille du texte, en points'));
    expect(screen.queryByRole('menuitemradio', { name: /Citation/ })).toBeNull();
    await userEvent.click(screen.getByRole('menuitemradio', { name: '24 pt' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(first(handle)).toMatchObject({ content: [{ marks: [{ attrs: { size: 24 } }] }] });
    await userEvent.click(bar.getByRole('button', { name: 'Plus d’outils' }));
    expect(screen.getByRole('menuitem', { name: /Taille du texte/ }).textContent).toBe('Taille du texte24 pt');
  });
});
