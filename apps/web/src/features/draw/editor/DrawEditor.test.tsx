// @vitest-environment happy-dom
// The drawing editor mounted on a fake engine: the overlay of its profile, the shortcuts only while it has the focus,
// the canvas' events turned into steps (`onChange`), the handle.
import { FULL_PROFILE, type DrawDocument, type EditorProfile } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeKit } from './test/fake-engine';
import { withRects } from './test/docs';
import type { DrawEditorHandle } from './types';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('./test/fake-engine').fakeKit> | null }));
vi.mock('./fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('./DrawEditor');

afterEach(cleanup);

function mount(o: { profile?: EditorProfile; document?: DrawDocument; onSave?: () => void } = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const handle = createRef<DrawEditorHandle>();
  const view = render(
    <DrawEditor
      profile={o.profile ?? FULL_PROFILE}
      document={o.document ?? withRects(2)}
      blobs={new Map()}
      onChange={onChange}
      onClose={() => {}}
      onSave={o.onSave}
      title="Mon dessin"
      handle={handle}
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  return { onChange, handle, root, engine: () => fake.current!.engines.at(-1)!, stills: fake.current.stills };
}

describe('the overlay', () => {
  test('the title, the history, Enregistrer when the host saves, the tools, the layers', () => {
    mount({ onSave: () => {} });
    expect(screen.getByText('Mon dessin')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Annuler/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Rétablir/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Enregistrer/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sélection/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Formes/ })).toBeTruthy();
    expect(screen.getByText('2/10')).toBeTruthy();
  });

  test('no Enregistrer without onSave; only the profile’s tools', () => {
    mount({ profile: { ...FULL_PROFILE, tools: ['select'] } });
    expect(screen.queryByRole('button', { name: /Enregistrer/ })).toBeNull();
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

describe('the canvas’ events', () => {
  test('a gesture’s transforms make a step; undo brings the document back', () => {
    const { root, onChange, engine } = mount();
    const doc = engine().shown!;
    const [a] = doc.layers;
    act(() => engine().emit(l => l.transformed?.([{ id: a.id, t: { ...a.t, x: a.t.x + 40 } }])));
    expect(onChange).toHaveBeenCalledTimes(1);
    const changed: DrawDocument = onChange.mock.calls[0][0];
    expect(changed.layers[0].t.x).toBe(a.t.x + 40);
    expect(engine().shown).toBe(changed);
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(engine().shown).toBe(doc);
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
