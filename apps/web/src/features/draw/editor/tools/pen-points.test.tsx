// @vitest-environment happy-dom
// Plume and Points in the editor, on a fake engine: the pen's clicks become a vector layer in the pen's paints (its
// preview meanwhile, its keys, the layer limit), and the Points mode's events become the model's operations — one
// step each, undone by Ctrl+Z —, the chosen node's kind in the options bar, Suppr removing it.
import { FULL_PROFILE, type DrawDocument, type VectorLayer } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { EnginePointer } from '../engine/types';
import { fakeKit } from '../test/fake-engine';
import { blank, withRects } from '../test/docs';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('../test/fake-engine').fakeKit> | null }));
vi.mock('../fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('../DrawEditor');

afterEach(cleanup);

function mount(document: DrawDocument) {
  fake.current = fakeKit();
  const view = render(
    <DrawEditor
      profile={FULL_PROFILE}
      document={document}
      blobs={new Map()}
      onChange={() => {}}
      onClose={() => {}}
      title="Dessin"
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  const engine = () => fake.current!.engines.at(-1)!;
  const pointer = (type: EnginePointer['type'], x: number, y: number) =>
    act(() =>
      engine().emit(l => l.pointer?.({ type, p: { x, y }, screen: { x, y }, shift: false, alt: false, ctrl: true })),
    );
  const click = (x: number, y: number) => (pointer('down', x, y), pointer('up', x, y));
  return { root, engine, pointer, click, doc: () => engine().shown! };
}

describe('Plume', () => {
  test('clicks, a drag, then the first node: a closed vector, filled with the primary, outlined with the secondary', () => {
    const { root, engine, pointer, click, doc } = mount(blank());
    fireEvent.keyDown(root, { key: 'p' });
    expect(engine().current).toEqual({ kind: 'pointer', cursor: 'crosshair' });
    click(100, 100);
    pointer('down', 200, 100);
    pointer('move', 240, 120);
    pointer('up', 240, 120);
    click(150, 200);
    pointer('move', 300, 300);
    const preview = engine().previews.at(-1)!;
    expect(preview.nodes?.nodes).toHaveLength(3);
    expect(preview.layers?.[0].kind).toBe('vector');
    click(101, 101);
    const [v] = doc().layers as VectorLayer[];
    expect(v).toMatchObject({ kind: 'vector', name: 'Vecteur 1' });
    const [path] = v.items;
    expect(path.subpaths[0].closed).toBe(true);
    expect(path.subpaths[0].nodes.map(n => n.kind)).toEqual(['corner', 'symmetric', 'corner']);
    expect(path.fill).toBe(doc().palette.primary);
    expect(path.stroke).toMatchObject({ paint: doc().palette.secondary, width: 4 });
    expect(v.t).toMatchObject({ rotation: 0, scaleX: 1 });
    expect(engine().selected).toEqual([v.id]);
    expect(engine().previews.at(-1)).toBeNull();
  });

  test('Entrée leaves it open (no fill); Retour arrière and Échap while drawing touch no layer', () => {
    const { root, click, doc } = mount(withRects(1));
    fireEvent.keyDown(root, { key: 'p' });
    click(10, 10);
    click(60, 10);
    click(60, 60);
    fireEvent.keyDown(root, { key: 'Backspace' });
    expect(doc().layers).toHaveLength(1);
    fireEvent.keyDown(root, { key: 'Enter' });
    const v = doc().layers[1] as VectorLayer;
    expect(v.items[0]).toMatchObject({ fill: null, subpaths: [{ closed: false }] });
    expect(v.items[0].subpaths[0].nodes).toHaveLength(2);
    click(300, 300);
    click(350, 300);
    fireEvent.keyDown(root, { key: 'Escape' });
    fireEvent.keyDown(root, { key: 'Enter' });
    expect(doc().layers).toHaveLength(2);
  });

  test('past the layer limit, nothing is drawn: the limit’s message', () => {
    const { root, click, doc } = mount(withRects(10));
    fireEvent.keyDown(root, { key: 'p' });
    click(10, 10);
    expect(screen.getByText(/10 calques au plus/)).toBeTruthy();
    expect(doc().layers).toHaveLength(10);
  });
});

describe('Points', () => {
  test('an edit is one step (a shape becomes a vector), Ctrl+Z brings it back', () => {
    const { root, engine, doc } = mount(withRects(1));
    const before = doc();
    const [r] = before.layers;
    fireEvent.keyDown(root, { key: 'a' });
    expect(engine().current).toEqual({ kind: 'points' });
    const node = { id: r.id, item: r.id, sub: 0, node: 0 };
    act(() => engine().emit(l => l.nodeEdited?.({ kind: 'move', node, p: { x: -80, y: -40 } })));
    expect(doc().layers[0].kind).toBe('vector');
    fireEvent.keyDown(root, { key: 'z', ctrlKey: true });
    expect(doc()).toBe(before);
  });

  test('the chosen node’s kind in the options bar; Suppr removes the node, not the layer', () => {
    const { root, engine, doc } = mount(withRects(1));
    const [r] = doc().layers;
    fireEvent.keyDown(root, { key: 'a' });
    act(() => engine().emit(l => l.selection?.([r.id])));
    expect(screen.queryByRole('group', { name: 'Type du point' })).toBeNull();
    const node = { id: r.id, item: r.id, sub: 0, node: 1 };
    act(() => engine().emit(l => l.nodeChosen?.(node)));
    expect(engine().node).toEqual(node);
    fireEvent.click(screen.getByRole('button', { name: 'Lisse' }));
    const v = doc().layers[0] as VectorLayer;
    expect(v.items[0].subpaths[0].nodes[1].kind).toBe('smooth');
    expect(screen.getByRole('button', { name: 'Lisse' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(root, { key: 'Delete' });
    expect((doc().layers[0] as VectorLayer).items[0].subpaths[0].nodes).toHaveLength(3);
    expect(engine().node).toBeNull();
    fireEvent.keyDown(root, { key: 'Delete' });
    expect(doc().layers).toHaveLength(0);
  });
});
