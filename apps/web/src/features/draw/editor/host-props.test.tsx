// @vitest-environment happy-dom
// What a host adds to the editor (host.ts; openspec add-book-app design.md § 3), on a fake engine: its marks shown and
// snapped to, its section of a layer's « ⋯ », the chosen layers told, no ✕ without `onClose`, the handle's selection
// and operation, a still of a part of the board, a kit given never closed by the editor, the profile's arrow steps,
// its fonts in the text tool, its history in Annuler / Rétablir. Without them, the Dessin's editor (DrawEditor.test).
import { FULL_PROFILE, makeText, type DrawDocument, type EditorProfile } from '@slopesque/draw';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MenuItem } from '../../../design';
import type { EngineKit } from './engine/types';
import { NO_HOST, type HostFont, type HostHistory, type HostMarks } from './host';
import { snapperOf } from './snapping';
import { plus, storeOf, withRects } from './test/docs';
import { fakeKit } from './test/fake-engine';
import type { DrawEditorHandle, DrawEditorProps } from './types';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('./test/fake-engine').fakeKit> | null }));
vi.mock('./fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('./DrawEditor');

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {})); // no FontFace in happy-dom
afterEach(() => vi.restoreAllMocks());

type HostProps = Pick<
  DrawEditorProps,
  'marks' | 'layerMenu' | 'onSelection' | 'fonts' | 'history' | 'kit' | 'titleMenu'
>;

function mount(o: HostProps & { profile?: EditorProfile; document?: DrawDocument; close?: boolean } = {}) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const handle = createRef<DrawEditorHandle>();
  const { profile = FULL_PROFILE, document = withRects(2), close = true, ...host } = o;
  const view = render(
    <DrawEditor
      profile={profile}
      document={document}
      blobs={new Map()}
      onChange={onChange}
      onClose={close ? () => {} : undefined}
      title="Page 3"
      handle={handle}
      {...host}
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  const engine = () => fake.current!.engines.at(-1)!;
  const doc = (): DrawDocument => onChange.mock.calls.at(-1)![0];
  const choose = (ids: string[]) => act(() => engine().emit(l => l.selection?.(ids)));
  const ids = document.layers.map(l => l.id);
  return { view, root, handle, onChange, engine, doc, choose, ids, fake: fake.current };
}

const MARKS: HostMarks = {
  lines: [
    { axis: 'x', at: 40, style: 'solid' },
    { axis: 'y', at: 60, style: 'accent' },
  ],
  zones: [{ rect: { x: 0, y: 0, w: 40, h: 600 } }],
  shown: true,
  snap: true,
};

describe('the title menu', () => {
  test('shown bare in place of the title — no glass frame of its own around the host’s control —, kept narrow', () => {
    const { root } = mount({ titleMenu: <button type="button">Page 3 ▾</button> });
    const title = root.querySelector('.draw-title')!;
    expect(title.classList.contains('is-menu')).toBe(true);
    expect(title.classList.contains('glass')).toBe(false);
    expect(within(title as HTMLElement).getByRole('button', { name: 'Page 3 ▾' })).toBeTruthy();
    expect(screen.queryByText('Page 3')).toBeNull(); // the plain title is not shown beside it
  });

  test('without it, the title in its glass, as the Dessin has it', () => {
    const title = mount().root.querySelector('.draw-title')!;
    expect(title.classList.contains('glass')).toBe(true);
    expect(title.classList.contains('is-menu')).toBe(false);
  });
});

describe('the marks', () => {
  test('given to the engine; none without them', () => {
    expect(mount({ marks: MARKS }).engine().hostMarksSet).toBe(MARKS);
    expect(mount().engine().hostMarksSet).toBeNull();
  });

  test('a layer moved snaps to their lines, the guides and the grid off; not when they do not snap', () => {
    const doc = withRects(1);
    const store = storeOf({ ...doc, view: { ...doc.view, grid: 'off', guides: false } });
    const snap = snapperOf(store);
    const box = { x: 43, y: 200, w: 100, h: 50 };
    expect(snap(box, [])).toBeNull();
    store.getState().set({ host: { ...NO_HOST, marks: MARKS } });
    expect(snap(box, [])).toMatchObject({ dx: -3, dy: 0 });
    store.getState().set({ host: { ...NO_HOST, marks: { ...MARKS, snap: false } } });
    expect(snap(box, [])).toBeNull();
  });
});

describe('the layer menu and the selection', () => {
  test('the host’s entries after « Édition », for the chosen layers; one closes the menu', () => {
    const act1 = vi.fn();
    const { choose, ids } = mount({
      layerMenu: ids => (
        <MenuItem icon="copy" onClick={() => act1(ids)}>
          Agir sur {ids.length}
        </MenuItem>
      ),
    });
    choose([ids[0]!]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions du calque' })[0]!);
    const menu = screen.getByRole('menu');
    const item = within(menu).getByRole('menuitem', { name: 'Agir sur 1' });
    expect(item.closest('.draw-layer-menu-host')).toBeTruthy();
    fireEvent.click(item);
    expect(act1).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('each change of the chosen layers is told to the host', () => {
    const onSelection = vi.fn();
    const { choose, ids } = mount({ onSelection });
    const [a, b] = ids;
    choose([a!]);
    choose([a!, b!]);
    choose([]);
    expect(onSelection.mock.calls.map(c => c[0])).toEqual([[a], [a, b], []]);
  });
});

describe('the frame and the handle', () => {
  test('no ✕ without `onClose`', () => {
    mount({ close: false });
    expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull();
    mount();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeTruthy();
  });

  test('the handle: the chosen layers, an operation on the open level (one step), a refusal changes nothing', () => {
    const { handle, choose, onChange, doc, ids } = mount();
    const [a] = ids;
    expect(handle.current!.selection()).toEqual([]);
    choose([a!]);
    expect(handle.current!.selection()).toEqual([a]);
    let ok = false;
    act(() => void (ok = handle.current!.apply(d => ({ ...d, layers: d.layers.filter(l => l.id !== a) }))));
    expect(ok).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(doc().layers.map(l => l.id)).not.toContain(a);
    act(() => void (ok = handle.current!.apply(() => ({ ok: false, refusal: { kind: 'locked' } }))));
    expect(ok).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('a still of a part of the board', async () => {
    const { handle, fake: f } = mount();
    const box = { x: 10, y: 20, w: 300, h: 200 };
    await handle.current!.still({ maxSide: null, box, type: 'image/png', quality: 1, frame: null });
    expect(f.stillOptions.at(-1)!.box).toEqual(box);
  });

  test('a kit given is its host’s: the editor never closes it', () => {
    const kit: EngineKit = fakeKit().kit;
    const dispose = vi.spyOn(kit.renderer, 'dispose');
    const { view } = mount({ kit });
    view.unmount();
    expect(dispose).not.toHaveBeenCalled();
  });
});

describe('the profile’s arrows', () => {
  test('a step and a far step of its own', () => {
    const profile = { ...FULL_PROFILE, nudge: { step: 2, far: 25, unit: { name: 'px' as const, px: 1 } } };
    const document = withRects(1);
    const layer = document.layers[0]!;
    const { root, choose, doc } = mount({ profile, document });
    choose([layer.id]);
    fireEvent.keyDown(root, { key: 'ArrowRight' });
    expect(doc().layers[0]!.t.x).toBe(layer.t.x + 2);
    fireEvent.keyDown(root, { key: 'ArrowDown', shiftKey: true });
    expect(doc().layers[0]!.t.y).toBe(layer.t.y + 25);
  });
});

describe('the host’s fonts', () => {
  test('« Polices importées » after the bundled ones; one chosen writes `book:<family>`', () => {
    const fonts: HostFont[] = [{ family: 'Ma Police' }];
    const base = withRects(1);
    const text = makeText(
      base,
      { text: 'Il était une fois', font: 'lora', size: 40, weight: 400, italic: false, align: 'left' },
      { x: 200, y: 200 },
    );
    const { root, choose, doc } = mount({ fonts, document: plus(base, text) });
    fireEvent.keyDown(root, { key: 't' });
    choose([text.id]);
    fireEvent.click(screen.getByRole('button', { name: 'Police : Lora' }));
    expect(screen.getByText('Polices importées')).toBeTruthy();
    const options = screen.getAllByRole('option');
    expect(options.at(-1)!.getAttribute('aria-label')).toBe('Ma Police');
    fireEvent.click(options.at(-1)!);
    expect(doc().layers[1]).toMatchObject({ font: 'book:Ma Police' });
  });
});

describe('the host’s history', () => {
  test('Annuler, Rétablir and their keys are its while it gives it; the drawing’s again without it', () => {
    const history: HostHistory = { undo: vi.fn(), redo: vi.fn(), can: () => ({ undo: true, redo: false }) };
    const { root, onChange, view } = mount({ history });
    const undo = screen.getByRole('button', { name: /Annuler/ });
    expect(undo.hasAttribute('disabled')).toBe(false); // the drawing has no step: the host's can
    expect(screen.getByRole('button', { name: /Rétablir/ }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(undo);
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(history.undo).toHaveBeenCalledTimes(2);
    expect(history.redo).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    view.unmount();
    mount();
    expect(screen.getByRole('button', { name: /Annuler/ }).hasAttribute('disabled')).toBe(true);
  });

  test('its buttons follow can() when the editor’s state changes, or when the host gives a new history', () => {
    const can = { undo: false, redo: false };
    const history: HostHistory = { undo: vi.fn(), redo: vi.fn(), can: () => ({ ...can }) };
    const { choose, ids, view } = mount({ history });
    const redo = () => screen.getByRole('button', { name: /Rétablir/ });
    expect(redo().hasAttribute('disabled')).toBe(true);
    can.redo = true; // not watched: read again with the editor's next change
    choose([ids[0]]);
    expect(redo().hasAttribute('disabled')).toBe(false);
    view.rerender(
      <DrawEditor
        profile={FULL_PROFILE}
        document={withRects(2)}
        blobs={new Map()}
        onChange={() => {}}
        title="Page 3"
        history={{ ...history, can: () => ({ undo: false, redo: false }) }}
      />,
    );
    expect(redo().hasAttribute('disabled')).toBe(true);
  });
});
