// @vitest-environment happy-dom
// The drawing editor mounted on a fake engine: the overlay of its profile, the shortcuts only while it has the focus,
// the canvas' events turned into steps (`onChange`), the handle.
import { FULL_PROFILE, projectSnapshot, type DrawDocument, type EditorProfile } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeKit } from './test/fake-engine';
import { withRects } from './test/docs';
import type { DrawEditorHandle } from './types';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('./test/fake-engine').fakeKit> | null }));
vi.mock('./fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('./DrawEditor');

afterEach(cleanup);

interface Mount {
  profile?: EditorProfile;
  document?: DrawDocument;
  past?: DrawDocument[];
  onSaveShortcut?: () => void;
}

function mount(o: Mount = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const handle = createRef<DrawEditorHandle>();
  const view = render(
    <DrawEditor
      profile={o.profile ?? FULL_PROFILE}
      document={o.document ?? withRects(2)}
      past={o.past?.map(projectSnapshot)}
      blobs={new Map()}
      onChange={onChange}
      onClose={() => {}}
      onSaveShortcut={o.onSaveShortcut}
      title="Mon dessin"
      handle={handle}
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  return { onChange, handle, root, engine: () => fake.current!.engines.at(-1)!, stills: fake.current.stills };
}

describe('the overlay', () => {
  test('the title, the history, never « Enregistrer » (the host saves by itself), the tools, the layers', () => {
    mount({ onSaveShortcut: () => {} });
    expect(screen.getByText('Mon dessin')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Annuler/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Rétablir/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Enregistrer/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Sélection/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Formes/ })).toBeTruthy();
    expect(screen.getByText('2/10')).toBeTruthy();
  });

  test('only the profile’s tools', () => {
    mount({ profile: { ...FULL_PROFILE, tools: ['select'] } });
    expect(screen.queryByRole('button', { name: /Formes/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Sélection/ })).toBeTruthy();
  });
});

describe('the shortcuts', () => {
  test('read on the editor: a letter chooses a tool, its engine mode follows', () => {
    const { root, engine } = mount();
    fireEvent.keyDown(root, { key: 'r' });
    expect(screen.getByRole('button', { name: /Formes : Rectangle/ }).getAttribute('aria-pressed')).toBe('true');
    expect(engine().current).toEqual({ kind: 'pointer', cursor: 'crosshair' });
  });

  test('a tool the profile lacks is no shortcut', () => {
    const { root, engine } = mount({ profile: { ...FULL_PROFILE, tools: ['select'] } });
    fireEvent.keyDown(root, { key: 'r' });
    expect(engine().current).toEqual({ kind: 'select' });
  });

  test('Ctrl+S and Cmd+S are the host’s: it saves, the browser does not; without a host saving, not the editor’s', () => {
    const onSaveShortcut = vi.fn();
    const { root } = mount({ onSaveShortcut });
    expect(fireEvent.keyDown(root, { key: 's', ctrlKey: true })).toBe(false); // prevented
    expect(fireEvent.keyDown(root, { key: 'S', metaKey: true })).toBe(false);
    expect(fireEvent.keyDown(root, { key: 's', ctrlKey: true, repeat: true })).toBe(false);
    expect(onSaveShortcut).toHaveBeenCalledTimes(2);
    expect(fireEvent.keyDown(root, { key: 's' })).toBe(true); // S alone: no tool, nothing saved
    expect(onSaveShortcut).toHaveBeenCalledTimes(2);
    cleanup();
    const bare = mount();
    expect(fireEvent.keyDown(bare.root, { key: 's', ctrlKey: true })).toBe(true);
  });

  test('never from a window over the editor, nor from outside it', () => {
    const { root, onChange } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Couleur principale' }));
    const picker = screen.getByRole('dialog', { name: 'Couleur principale' });
    fireEvent.keyDown(picker, { key: 'x' });
    fireEvent.keyDown(document.body, { key: 'x' });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(root, { key: 'x' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('the focus rule', () => {
  test('a key typed in the chat (a field outside the editor) changes nothing', () => {
    const { onChange, engine } = mount();
    const chat = document.createElement('input');
    document.body.append(chat);
    for (const k of ['b', 'e', 'r', 'x', 'd', 'Delete', '?']) fireEvent.keyDown(chat, { key: k });
    chat.remove();
    expect(onChange).not.toHaveBeenCalled();
    expect(engine().current).toEqual({ kind: 'select' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('a key typed in an editor’s field (a layer’s name, a colour’s code) is the field’s', () => {
    const { root, onChange } = mount();
    const field = document.createElement('input');
    root.append(field);
    fireEvent.keyDown(field, { key: 'x' });
    fireEvent.keyDown(field, { key: 'Delete' });
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a control that disables itself when pressed leaves the focus on the page: the editor takes it back', async () => {
    const { root } = mount();
    const button = document.createElement('button');
    root.append(button);
    button.focus();
    button.blur(); // « Rétablir » on the last step disables itself: the browser drops the focus on the body
    button.disabled = true;
    fireEvent.pointerUp(button);
    await vi.waitFor(() => expect(document.activeElement).toBe(root));
    // a click in a window above (outside the editor's tree) is not the editor's
    const field = document.createElement('input');
    document.body.append(field);
    field.focus();
    fireEvent.pointerUp(field);
    await new Promise(r => requestAnimationFrame(r));
    expect(document.activeElement).toBe(field);
    field.remove();
  });

  test('while a text is written on the canvas, no shortcut', () => {
    const { root, onChange, engine } = mount();
    engine().writing = true;
    fireEvent.keyDown(root, { key: 'x' });
    fireEvent.keyDown(root, { key: 'r' });
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(engine().current).toEqual({ kind: 'select' });
    engine().writing = false;
    fireEvent.keyDown(root, { key: 'x' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('the grid and the help', () => {
  test('the grid’s round opens its menu: the grid’s three settings and the guides', () => {
    const { onChange } = mount();
    fireEvent.click(screen.getByRole('button', { name: /Grille/ }));
    const menu = screen.getByRole('menu', { name: 'Grille et repères' });
    expect(menu.textContent).toContain('Aucune grille');
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Grille visible/ }));
    expect(onChange.mock.calls.at(-1)![0].view.grid).toBe('visible');
    expect(screen.queryByRole('menu', { name: 'Grille et repères' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Grille/ }));
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Repères intelligents/ }));
    expect(onChange.mock.calls.at(-1)![0].view.guides).toBe(false);
  });

  test('Ctrl+’ goes round none, invisible, visible', () => {
    const { root, onChange } = mount();
    const seen = () => onChange.mock.calls.at(-1)![0].view.grid;
    for (const grid of ['hidden', 'visible', 'off']) {
      fireEvent.keyDown(root, { key: "'", ctrlKey: true });
      expect(seen()).toBe(grid);
    }
  });

  test('no grid in a profile without it', () => {
    mount({ profile: { ...FULL_PROFILE, grid: false } });
    expect(screen.queryByRole('button', { name: /Grille/ })).toBeNull();
  });

  test('F1, ? and Aide open the help; « ⋯ » → Aide et raccourcis opens it at the shortcuts', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const { root } = mount();
    const help = () => screen.queryByRole('dialog', { name: 'Dessin — l’aide' });
    const close = () => fireEvent.click(within(help()!).getByRole('button', { name: 'Fermer' }));
    fireEvent.keyDown(root, { key: 'F1' });
    expect(help()).toBeTruthy();
    close();
    expect(help()).toBeNull();
    fireEvent.keyDown(root, { key: '?', shiftKey: true });
    expect(help()).toBeTruthy();
    close();
    fireEvent.click(screen.getByRole('button', { name: /^Aide/ }));
    expect(help()).toBeTruthy();
    expect(scroll).not.toHaveBeenCalled();
    close();
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Aide et raccourcis/ }));
    expect(help()).toBeTruthy();
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});

describe('the canvas’ events', () => {
  test('a gesture’s transforms make a step; undo brings the document back', () => {
    const { root, onChange, engine } = mount();
    const doc = engine().shown!;
    const [a] = doc.layers;
    act(() => engine().emit(l => l.transformed?.([{ id: a.id, t: { ...a.t, x: a.t.x + 40 } }], null)));
    expect(onChange).toHaveBeenCalledTimes(1);
    const changed: DrawDocument = onChange.mock.calls[0][0];
    expect(changed.layers[0].t.x).toBe(a.t.x + 40);
    expect(engine().shown).toBe(changed);
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(engine().shown).toBe(doc);
  });

  test('the kept steps undo at once; each step gives the host the newest steps to keep', () => {
    const before = [withRects(0), withRects(1)];
    const doc = withRects(2);
    const { root, onChange, engine } = mount({ document: doc, past: before });
    expect(screen.getByRole('button', { name: /Annuler/ }).hasAttribute('disabled')).toBe(false);
    const [a] = engine().shown!.layers;
    act(() => engine().emit(l => l.transformed?.([{ id: a.id, t: { ...a.t, x: a.t.x + 40 } }], null)));
    expect(onChange.mock.calls[0][2]).toEqual([...before, doc].map(projectSnapshot));
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(engine().shown).toEqual(before[1]);
    expect(onChange.mock.calls.at(-1)![2]).toEqual([projectSnapshot(before[0])]); // never the redos
  });

  test('a profile that keeps no step gives none', () => {
    const profile = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, keptHistory: 0 } };
    const { onChange, engine } = mount({ profile, past: [withRects(1)] });
    const [a] = engine().shown!.layers;
    act(() => engine().emit(l => l.transformed?.([{ id: a.id, t: { ...a.t, x: a.t.x + 40 } }], null)));
    expect(onChange.mock.calls[0][2]).toEqual([]);
  });

  test('a choice on the canvas is the editor’s; Suppr removes it', () => {
    const { root, engine } = mount();
    const [a, b] = engine().shown!.layers;
    act(() => engine().emit(l => l.selection?.([b.id])));
    expect(engine().selected).toEqual([b.id]);
    fireEvent.keyDown(root, { key: 'Delete' });
    expect(engine().shown!.layers.map(l => l.id)).toEqual([a.id]);
  });
});

describe('the handle', () => {
  test('the document, its info, a still from the renderer, the SVG of a vector work; no animation yet', async () => {
    const { handle, stills } = mount();
    const h = handle.current!;
    expect(h.document().layers).toHaveLength(2);
    expect(h.info()).toMatchObject({ layers: 2 });
    const blob = await h.still({ maxSide: 256, type: 'image/png', quality: 1, frame: null });
    expect(blob.type).toBe('image/png');
    expect(stills).toHaveLength(1);
    await expect(h.animation({ maxSide: 256, as: 'webp' })).rejects.toThrow();
    await expect(h.svg()).resolves.toMatch(/^<\?xml[^>]*>\n<svg /);
  });
});
