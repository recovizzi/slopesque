// @vitest-environment happy-dom
// The compositions in the layers panel and the level bar, on the editor's store (spec « Composition : créer »,
// « entrer et appliquer », « le temps », « imbrication et limites », « mixer et figer »): « Animer ce calque » makes
// and opens one; the breadcrumb and « ✓ Appliquer » (its tip, the compact trail); the row's detail (no badge), a
// double click opening it; its menu (Ouvrir and Figer en images under « Animation », En boucle | Une fois under « Lecture »), greyed at the deepest level; « Mixer »
// of a composition and « Figer en images » confirmed, then baked through the renderer; the 40 layers' message.
import {
  countLayers,
  FULL_PROFILE,
  levelView,
  makeShape,
  type CompLayer,
  type DrawDocument,
  type LevelPath,
} from '@slopesque/draw';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { LayersPanel } from '../layers/LayersPanel';
import { LimitNote } from '../overlay/LimitNote';
import { ToolColumn } from '../overlay/ToolColumn';
import { EditorContext } from '../store/context';
import { levelDoc, rootDoc } from '../store/levels';
import { animatedDoc } from '../test/anim';
import { plus, storeOf } from '../test/docs';
import { fakeRenderer } from '../test/fake-engine';
import { composed, smallRects, withShapes } from '../test/levels';
import { BakeHost } from './BakeConfirm';
import { LevelBar } from './LevelBar';

function mount(doc: DrawDocument, o: { narrow?: boolean } = {}) {
  const fake = fakeRenderer();
  const store = storeOf(doc, FULL_PROFILE, fake.renderer);
  render(
    <EditorContext value={store}>
      <LevelBar narrow={o.narrow ?? false} />
      <ToolColumn tools={[]} />
      <LimitNote />
      <LayersPanel pill={false} />
      <BakeHost />
    </EditorContext>,
  );
  return { store, fake };
}

const row = (name: string) => screen.getAllByRole('listitem').find(r => r.textContent?.startsWith(name))!;
const openMenu = (name: string) =>
  fireEvent.click(within(row(name)).getByRole('button', { name: 'Actions du calque' }));
/** The entry of the open menu whose text is `name` (a menuitem, or a menuitemradio: En boucle, Une fois). */
const item = (name: string) =>
  within(screen.getByRole('menu')).getByText(name).closest<HTMLElement>('[role^="menuitem"]')!;
const noItem = (name: string) => within(screen.getByRole('menu')).queryByText(name) === null;
const comps = (doc: DrawDocument) => doc.layers.filter((l): l is CompLayer => l.kind === 'comp');

/** An animation of `n` frames, a rectangle « Rectangle » made a composition « Rectangle » (4 frames: its span copied
 *  from the project's), and a free rectangle. */
function animatedWithComp(n = 4) {
  let d = animatedDoc(n);
  const shape = makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 200, y: 200 });
  d = plus(d, shape);
  d = plus(d, makeShape(d, { shape: 'ellipse', w: 60, h: 60, strokeWidth: 0 }, { x: 500, y: 300 }));
  return { ...composed(d, [], [shape.id]), shape: shape.id };
}

describe('Animer ce calque, the level bar', () => {
  test('« Animer ce calque » makes a composition of the layer and opens it; « ✓ Appliquer » goes back', () => {
    const { store } = mount(smallRects(2));
    openMenu('Rectangle 2');
    fireEvent.click(item('Animer ce calque'));
    const s = store.getState();
    expect(s.level).toHaveLength(1);
    const [comp] = comps(rootDoc(s));
    expect(comp).toMatchObject({ name: 'Rectangle 2', playback: 'loop' });
    const bar = screen.getByRole('navigation', { name: 'Niveaux' });
    expect(bar.textContent).toContain('Projet');
    expect(bar.textContent).toContain('Rectangle 2');
    const apply = within(bar).getByRole('button', { name: 'Appliquer' });
    expect(apply.getAttribute('data-tip')).toBe('Appliquer à Projet (Échap)');
    fireEvent.click(apply);
    expect(store.getState().level).toEqual([]);
    expect(screen.queryByRole('navigation', { name: 'Niveaux' })).toBeNull();
    expect(row('Rectangle 2').textContent).toContain('1 image');
  });

  test('a link of the trail goes up to its level; the tip names the parent; compact: « ‹ », the dots', () => {
    const base = smallRects(1);
    const first = composed(base, [], [base.layers[0].id]);
    const a = first.id;
    const doc = withShapes(first.doc, [a], 1);
    const inner = levelView(doc, [a])!.layers.at(-1)!.id;
    const b = composed(doc, [a], [inner]);
    const { store } = mount(b.doc, { narrow: true });
    act(() => void store.getState().enterLevel([a, b.id]));
    const bar = screen.getByRole('navigation');
    expect(bar.getAttribute('aria-label')).toMatch(/^Niveaux : Projet › Rectangle 1 › Rectangle \d$/);
    expect(bar.querySelectorAll('.breadcrumb-dot')).toHaveLength(FULL_PROFILE.comp!.depth + 1);
    expect(bar.querySelectorAll('.breadcrumb-dot.is-open')).toHaveLength(3);
    expect(within(bar).getByRole('button', { name: 'Appliquer' }).getAttribute('data-tip')).toBe(
      'Appliquer à Rectangle 1 (Échap)',
    );
    fireEvent.click(within(bar).getByRole('button', { name: 'Remonter à Rectangle 1' }));
    expect(store.getState().level).toEqual([a]);
  });

  test('« Voir le reste » in « Plus d’outils », only in a composition', () => {
    const base = smallRects(2);
    const { doc, id } = composed(base, [], [base.layers[0].id]);
    const { store } = mount(doc);
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    expect(noItem('Voir le reste')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    act(() => void store.getState().enterLevel([id]));
    fireEvent.click(screen.getByRole('button', { name: 'Plus d’outils' }));
    const rest = item('Voir le reste');
    expect(rest.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(rest);
    expect(store.getState().rest).toBe('hidden');
  });
});

describe('a composition’s row and menu', () => {
  test('a double click opens it; the row has no badge, only « 4 images » when it has no span bar', () => {
    const { doc, id } = animatedWithComp();
    const { store } = mount(doc);
    expect(within(row('Rectangle')).queryByRole('button', { name: /En boucle|Une fois/ })).toBeNull();
    expect(row('Rectangle').textContent).not.toMatch(/↻|1×/);
    fireEvent.doubleClick(within(row('Rectangle')).getByRole('button', { pressed: false }));
    expect(store.getState().level).toEqual([id]);
  });

  test('its menu: « Rectangle 1 · composition », Ouvrir and Figer under Animation, « En boucle | Une fois » under Lecture', () => {
    const { doc, id } = animatedWithComp();
    const { store } = mount(doc);
    openMenu('Rectangle');
    const menu = screen.getByRole('menu');
    expect(menu.textContent).toMatch(/^Rectangle \d · composition/);
    const animation = within(menu).getByRole('group', { name: 'Animation' });
    expect(within(animation).getByRole('menuitem', { name: 'Ouvrir la composition' })).toBeTruthy();
    expect(within(animation).getByRole('menuitem', { name: 'Figer en images' })).toBeTruthy();
    const lecture = within(menu).getByRole('group', { name: 'Lecture' });
    expect(
      within(lecture)
        .getAllByRole('menuitemradio')
        .map(b => `${b.textContent}:${b.getAttribute('aria-checked')}`),
    ).toEqual(['En boucle:true', 'Une fois:false']);
    expect(item('Une fois').getAttribute('title')).toBe('Une fois (puis la dernière image)');
    expect(noItem('Animer ce calque')).toBe(true);
    expect(noItem('Pixelliser')).toBe(true);
    fireEvent.click(item('Une fois'));
    expect(comps(rootDoc(store.getState()))[0].playback).toBe('once');
    expect(item('Une fois').getAttribute('aria-checked')).toBe('true'); // the menu stays open on its choice
    fireEvent.click(item('Ouvrir la composition'));
    expect(store.getState().level).toEqual([id]);
  });

  test('three levels down, « Animer ce calque » is greyed with its reason', () => {
    let doc = smallRects(1);
    const path: string[] = [];
    for (let i = 0; i < 3; i++) {
      const view = levelView(doc, path)!;
      const r = composed(doc, path, [view.layers[0].id]);
      doc = withShapes(r.doc, [...path, r.id], i < 2 ? 0 : 1);
      path.push(r.id);
    }
    const { store } = mount(doc);
    act(() => void store.getState().enterLevel(path as LevelPath));
    const shape = levelDoc(store.getState()).layers.at(-1)!;
    openMenu(shape.name);
    const animate = item('Animer ce calque');
    expect(animate.getAttribute('aria-disabled')).toBe('true');
    expect(animate.getAttribute('data-tip')).toBe('3 niveaux de composition au plus');
  });

  test('past the project’s 40 layers: « 40 calques au plus dans le projet (40/40) » and « Mixer… »', () => {
    const base = smallRects(1);
    const first = composed(base, [], [base.layers[0].id]);
    const id = first.id;
    let doc = withShapes(first.doc, [id], 6); // « une composition qui en a 6 » (and the one composed)
    doc = withShapes(doc, [], 9);
    for (let k = 0; k < 3; k++) {
      const c = composed(doc, [], [doc.layers[1].id]);
      doc = withShapes(c.doc, [c.id], k < 2 ? 7 : 6);
    }
    const { store } = mount(doc);
    act(() => void store.getState().enterLevel([id]));
    expect(countLayers(rootDoc(store.getState()))).toBe(40);
    const view = levelDoc(store.getState());
    act(() => {
      store.getState().apply(
        {
          ...view,
          layers: [...view.layers, makeShape(view, { shape: 'rect', w: 10, h: 10, strokeWidth: 0 }, { x: 5, y: 5 })],
        },
        { on: 'level', adding: 'shape' },
      );
    });
    const note = screen.getAllByRole('status').find(n => n.classList.contains('draw-notice'))!;
    expect(note.textContent).toContain('40 calques au plus dans le projet (40/40)');
    expect(within(note).getByRole('button', { name: 'Mixer…' })).toBeTruthy();
  });
});

describe('mixing and freezing', () => {
  const ask = () => screen.getByRole('alertdialog');

  test('« Mixer » a composition and a shape: confirmed, one animated layer; the layer count goes down by two', async () => {
    const { doc } = animatedWithComp();
    const { store, fake } = mount(doc);
    const comp = comps(doc)[0].id;
    const ellipse = doc.layers.at(-1)!.id;
    act(() => store.getState().select([comp, ellipse]));
    openMenu('Ellipse');
    fireEvent.click(item('Mixer en une animation…'));
    await waitFor(() => ask());
    expect(ask().textContent).toContain('Mixer en une animation ?');
    expect(ask().textContent).toContain('Les compositions mixées ne pourront plus être rouvertes');
    expect(ask().textContent).toMatch(/4 images, ≈ \d+ Ko/);
    const before = countLayers(rootDoc(store.getState()));
    fireEvent.click(within(ask()).getByRole('button', { name: 'Mixer' }));
    await waitFor(() => expect(countLayers(rootDoc(store.getState()))).toBe(before - 2));
    const made = rootDoc(store.getState()).layers.at(-1)!;
    expect(made.kind).toBe('frames');
    expect(store.getState().selection).toEqual([made.id]);
    expect(fake.jobs.length).toBeGreaterThan(0);
    const first = fake.jobs[0];
    expect(first.type).toBe('auto');
    expect(first.job.groups[first.group].recipe.steps.map(s => s.layer.id).sort()).toEqual([comp, ellipse].sort());
  });

  test('« Figer en images »: « Annuler » changes nothing; « Figer » makes it an animated layer, the same id', async () => {
    const { doc, id } = animatedWithComp();
    const { store } = mount(doc);
    openMenu('Rectangle');
    fireEvent.click(item('Figer en images'));
    await waitFor(() => ask());
    expect(ask().textContent).toContain('Figer en images ?');
    fireEvent.click(within(ask()).getByRole('button', { name: 'Annuler' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(rootDoc(store.getState())).toBe(doc);
    openMenu('Rectangle');
    fireEvent.click(item('Figer en images'));
    await waitFor(() => ask());
    fireEvent.click(within(ask()).getByRole('button', { name: 'Figer' }));
    await waitFor(() => expect(rootDoc(store.getState()).layers.find(l => l.id === id)?.kind).toBe('frames'));
    openMenu('Rectangle');
    expect(noItem('Ouvrir la composition')).toBe(true);
    act(() => store.getState().undo());
    expect(rootDoc(store.getState()).layers.find(l => l.id === id)?.kind).toBe('comp');
  });
});
