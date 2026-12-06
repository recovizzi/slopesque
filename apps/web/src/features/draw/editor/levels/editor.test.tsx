// @vitest-environment happy-dom
// The compositions in the mounted editor, on a fake engine (spec « Composition : entrer et appliquer »): a double
// click on a composition on the canvas opens it, the engine then given the rest of the project (dimmed, or hidden by
// « Voir le reste »), and Échap goes up one level only when nothing else is chosen or open — twice: two levels.
import { FULL_PROFILE, levelView, type DrawDocument } from '@slopesque/draw';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeKit } from '../test/fake-engine';
import { composed, smallRects, withShapes } from '../test/levels';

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
  /** The levels of the trail, the project first (null: no trail, the project open). */
  const trail = () => {
    const nav = screen.queryByRole('navigation', { name: 'Niveaux' });
    return nav ? [...nav.querySelectorAll('li')].map(li => li.textContent) : null;
  };
  /** Échap on the editor (and on the page, where the menus listen); whether something took it. */
  const escape = async () => {
    const taken = !fireEvent.keyDown(root, { key: 'Escape' });
    await act(() => new Promise(r => setTimeout(r, 0)));
    return taken;
  };
  return { root, engine, trail, escape };
}

/** « Personnage » holding « Bouche » (each a composition of a rectangle, the project's rectangle beside). */
function nested() {
  const base = smallRects(2);
  const outer = composed(base, [], [base.layers[0].id]);
  const doc = withShapes(outer.doc, [outer.id], 1);
  const mouth = levelView(doc, [outer.id])!.layers[0].id;
  const inner = composed(doc, [outer.id], [mouth]);
  return { doc: inner.doc, outer: outer.id, inner: inner.id };
}

describe('entering and leaving', () => {
  test('a double click on a composition opens it; the engine gets the rest, hidden with « Voir le reste »', () => {
    const { doc, outer } = nested();
    const { engine, trail } = mount(doc);
    expect(engine().rested).toBeNull();
    act(() => engine().emit(l => l.doubleClick?.({ p: { x: 100, y: 100 }, id: outer })));
    expect(trail()?.[0]).toBe('Projet');
    expect(engine().rested).toMatchObject({ hidden: false });
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    fireEvent.click(screen.getByText('Voir le reste'));
    expect(engine().rested).toMatchObject({ hidden: true });
  });

  test('a double click on another layer does not open anything', () => {
    const { doc } = nested();
    const { engine, trail } = mount(doc);
    act(() => engine().emit(l => l.doubleClick?.({ p: { x: 200, y: 100 }, id: doc.layers[1].id })));
    expect(trail()).toBeNull();
  });

  test('Échap with a layer chosen deselects it first; then twice: « Bouche » → « Personnage » → the project', async () => {
    const { doc, outer, inner } = nested();
    const { engine, trail, escape } = mount(doc);
    act(() => engine().emit(l => l.doubleClick?.({ p: { x: 100, y: 100 }, id: outer })));
    act(() => engine().emit(l => l.doubleClick?.({ p: { x: 100, y: 100 }, id: inner })));
    expect(trail()).toHaveLength(3);
    act(() => engine().emit(l => l.selection?.([levelView(doc, [outer, inner])!.layers[0].id])));
    expect(await escape()).toBe(true); // deselecting takes it: the panel stays
    expect(engine().selected).toEqual([]);
    expect(trail()).toHaveLength(3);
    expect(await escape()).toBe(true); // taken: the panel's own Escape never closes the panel
    expect(trail()).toHaveLength(2);
    await escape();
    expect(trail()).toBeNull();
    expect(await escape()).toBe(false); // in the project: the key goes on
    expect(engine().rested).toBeNull();
  });

  test('Échap that closes a menu stays in the composition', async () => {
    const { doc, outer } = nested();
    const { engine, trail, escape } = mount(doc);
    act(() => engine().emit(l => l.doubleClick?.({ p: { x: 100, y: 100 }, id: outer })));
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    await escape();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(trail()).not.toBeNull();
  });

  test('Échap with a layer chosen and a menu open closes the menu only: the layer stays chosen', async () => {
    const { doc } = nested();
    const { engine, escape } = mount(doc);
    act(() => engine().emit(l => l.selection?.([doc.layers[1].id])));
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    await escape();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(engine().selected).toEqual([doc.layers[1].id]);
    expect(await escape()).toBe(true); // then it deselects, the key taken
    expect(engine().selected).toEqual([]);
    expect(await escape()).toBe(false); // nothing left: the key goes on to the panel
  });
});
