// @vitest-environment happy-dom
// « Faire évoluer » from a layer's « ⋯ » and Sélection's options bar (spec « Évolution : faire évoluer un calque »):
// one layer or several (a group: the same evolution), greyed with its reason; the window « Ajouter des images » every
// time without a strip's selection (from the current frame); on a selection of 2 frames, frames inserted (« Trop peu
// d'images »: 1 s at 10 per second, the evolution then covering 10 frames); the ◆ on the span bar (« Déplacer une
// étape »: a click goes there, on the current one its options, a drag one step); « Mixer dans l'animation » of an
// evolving layer.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { framesOf, FULL_PROFILE, setLocked, translateLayers, type EditorProfile } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { LayerFrameItems } from '../anim/LayerFrameItems';
import { SpanBar } from '../anim/SpanBar';
import { EditorContext, useLevelDoc } from '../store/context';
import { frameDoc, frameIndexOf, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { animatedDoc, framesLayer } from '../test/anim';
import { plus, storeOf, withRects } from '../test/docs';
import { evolving } from '../test/levels';
import { AddFramesWindow } from './AddFramesWindow';
import { EvolveButton, EvolveItem, evolveEntry } from './EvolveItem';

const NO_EVOLUTION: EditorProfile = { ...FULL_PROFILE, animation: { ...FULL_PROFILE.animation!, evolution: false } };
const on = (store: EditorStore, a: string, b = a) => act(() => store.getState().set({ frame: b, frameKeys: { a, b } }));

/** An animation of `n` frames, two rectangles; the store and the parts under test (the options bar's button on
 *  `button`'s layers, the first rectangle by default). */
function mount(
  n: number,
  ids: (rects: string[]) => string[],
  profile = FULL_PROFILE,
  button = (r: string[]) => [r[0]],
) {
  const doc = [0, 1].reduce(d => plus(d, withRects(1).layers[0]), animatedDoc(n));
  const rects = doc.layers.filter(l => l.kind === 'shape').map(l => l.id);
  const store = storeOf(doc, profile);
  render(
    <EditorContext value={store}>
      <div role="menu" aria-label="Calque">
        <EvolveItem ids={ids(rects)} onDone={() => {}} />
      </div>
      <EvolveButton ids={button(rects)} />
      <AddFramesWindow />
    </EditorContext>,
  );
  return { store, rects, frames: framesOf(doc).map(f => f.id) };
}

const keyFrames = (store: EditorStore, id: string) =>
  levelDoc(store.getState())
    .layers.find(l => l.id === id)!
    .motion!.keys.map(k => k.frame);
/** The window « Ajouter des images » answered with `value` (its unit as it opened), at `fps` images per second. */
function answer(value?: string, fps?: number) {
  const w = within(screen.getByRole('dialog', { name: 'Ajouter des images' }));
  if (value !== undefined)
    fireEvent.change(w.getByRole('textbox', { name: /^Durée de l’évolution/ }), { target: { value } });
  if (fps) fireEvent.click(w.getByRole('button', { name: `${fps} images par seconde` }));
  fireEvent.click(w.getByRole('button', { name: /^(Ajouter|Faire évoluer)$/ }));
}

describe('« Faire évoluer »', () => {
  test('one layer or several; locked or already evolving: greyed with the reason, named for several; the profile', () => {
    const { doc, id } = evolving(4);
    const other = doc.layers.find(l => l.id !== id)!;
    const name = doc.layers.find(l => l.id === id)!.name;
    expect(evolveEntry(doc, [other.id, id], FULL_PROFILE)?.reason).toBe(`Évolue déjà : ${name}`);
    expect(evolveEntry(doc, [id], FULL_PROFILE)?.reason).toBe('Évolue déjà');
    const two = withRects(2);
    expect(
      evolveEntry(
        two,
        two.layers.map(l => l.id),
        FULL_PROFILE,
      )?.reason,
    ).toBeNull();
    const locked = setLocked(two, two.layers[1].id, true);
    expect(evolveEntry(locked, [locked.layers[1].id], FULL_PROFILE)?.reason).toBe('Calque verrouillé');
    expect(
      evolveEntry(
        locked,
        locked.layers.map(l => l.id),
        FULL_PROFILE,
      )?.reason,
    ).toBe(`Calque verrouillé : ${locked.layers[1].name}`);
    expect(evolveEntry(doc, [id], NO_EVOLUTION)).toBeNull();
  });

  test('two layers chosen: the window for both, the same Début and Fin, one step, both chosen on the Fin', () => {
    const { store, rects, frames } = mount(10, r => r);
    on(store, frames[2]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Faire évoluer' }));
    expect(screen.getByText('L’évolution part de l’image 3, pour les 2 calques choisis.')).toBeTruthy();
    answer('0,5');
    for (const id of rects) expect(keyFrames(store, id)).toEqual([frames[2], frames[6]]);
    const s = store.getState();
    expect(s.history.past).toHaveLength(1);
    expect(s.selection).toEqual(rects);
    expect(frameIndexOf(s)).toBe(6);
  });

  test('from the menu on 1 → 10: the Début and the Fin, no window, the editor on the Fin; the button gone', () => {
    const { store, rects, frames } = mount(10, r => [r[0]]);
    on(store, frames[0], frames[9]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Faire évoluer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(keyFrames(store, rects[0])).toEqual([frames[0], frames[9]]);
    expect(frameIndexOf(store.getState())).toBe(9);
    expect(screen.queryByRole('button', { name: 'Faire évoluer' })).toBeNull();
  });

  test('the options bar’s button asks the length too; none without evolutions in the profile', () => {
    const { store, rects, frames } = mount(10, r => [r[0]]);
    fireEvent.click(screen.getByRole('button', { name: 'Faire évoluer' }));
    answer();
    expect(keyFrames(store, rects[0])).toEqual([frames[0], frames[9]]);
    cleanup();
    mount(10, r => [r[0]], NO_EVOLUTION);
    expect(screen.queryByRole('menuitem', { name: /Faire évoluer/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Faire évoluer/ })).toBeNull();
  });

  test('the button on one layer, then the menu on the other from the Fin: the window again, its frames added', () => {
    const { store, rects, frames } = mount(
      10,
      r => [r[1]],
      FULL_PROFILE,
      r => [r[0]],
    );
    fireEvent.click(screen.getByRole('button', { name: 'Faire évoluer' }));
    answer();
    expect(frameIndexOf(store.getState())).toBe(9);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Faire évoluer' }));
    expect(screen.getByText('L’évolution part de l’image 10.')).toBeTruthy();
    answer('0,5');
    const all = framesOf(levelDoc(store.getState())).map(f => f.id);
    expect(all).toHaveLength(14);
    expect(keyFrames(store, rects[0])).toEqual([frames[0], frames[9]]);
    expect(keyFrames(store, rects[1])).toEqual([frames[9], all[13]]);
  });

  test('« Trop peu d’images »: on 4 → 5, the window offers 1 s at 10 per second; accepted, 10 frames covered', () => {
    const { store, rects, frames } = mount(8, r => [r[0]]);
    on(store, frames[3], frames[4]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Faire évoluer' }));
    const w = within(screen.getByRole('dialog', { name: 'Ajouter des images' }));
    expect(w.getByText('L’évolution ne couvrirait que 2 images.')).toBeTruthy();
    expect((w.getByRole('textbox', { name: /^Durée de l’évolution/ }) as HTMLInputElement).value).toBe('1');
    expect(w.getByRole('button', { name: '10 images par seconde' }).getAttribute('aria-pressed')).toBe('true');
    expect(w.getByText('9 images ajoutées après le Début')).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Ajouter' }));
    const view = levelDoc(store.getState());
    const all = framesOf(view).map(f => f.id);
    const at = view.layers.find(l => l.id === rects[0])!.motion!.keys.map(k => all.indexOf(k.frame));
    expect(at).toEqual([3, 12]);
    expect(at[1] - at[0] + 1).toBe(10);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('image par image: the unit clicked says 1 s as 10 images, 4 images cover 4 frames; 15 per second converts', () => {
    const { store, rects, frames } = mount(8, r => [r[0]]);
    on(store, frames[3], frames[4]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Faire évoluer' }));
    const w = within(screen.getByRole('dialog', { name: 'Ajouter des images' }));
    const field = w.getByRole('textbox', { name: 'Durée de l’évolution' }) as HTMLInputElement;
    expect(w.getByText('10 images/s')).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Unité : s — passer en images' }));
    expect(field.value).toBe('10');
    fireEvent.click(w.getByRole('button', { name: '15 images par seconde' }));
    expect(w.getByText('15 images/s')).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Unité : images — passer en s' }));
    expect(field.value).toBe('0,67'); // 10 images at 15 per second
    fireEvent.click(w.getByRole('button', { name: 'Unité : s — passer en images' }));
    expect(field.value).toBe('10');
    fireEvent.change(field, { target: { value: '1' } });
    expect(w.getByText('De 2 à 300 images')).toBeTruthy(); // 20 s at 15 per second
    fireEvent.change(field, { target: { value: '4' } });
    expect(w.getByText('3 images ajoutées après le Début')).toBeTruthy();
    fireEvent.click(w.getByRole('button', { name: 'Ajouter' }));
    const view = levelDoc(store.getState());
    const all = framesOf(view).map(f => f.id);
    const at = view.layers.find(l => l.id === rects[0])!.motion!.keys.map(k => all.indexOf(k.frame));
    expect(at).toEqual([3, 6]);
    expect(
      framesOf(view)
        .slice(4, 7)
        .map(f => f.ms),
    ).toEqual([70, 70, 70]);
  });

  test('a length out of bounds is said; « Garder ces images » keeps the two frames', () => {
    const { store, rects, frames } = mount(8, r => [r[0]]);
    on(store, frames[3], frames[4]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Faire évoluer' }));
    const w = within(screen.getByRole('dialog', { name: 'Ajouter des images' }));
    fireEvent.change(w.getByRole('textbox', { name: /^Durée de l’évolution/ }), { target: { value: '0' } });
    expect(w.getByText(/^De 0,1 à/)).toBeTruthy();
    expect(w.getByRole('button', { name: 'Ajouter' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(w.getByRole('button', { name: 'Garder ces images' }));
    const keys = levelDoc(store.getState()).layers.find(l => l.id === rects[0])!.motion!.keys;
    expect(keys.map(k => k.frame)).toEqual([frames[3], frames[4]]);
  });
});

/** The ballon from frame 1 to 10 on its span bar, 100 px wide (frame i at x = i · 100 / 9). */
function marks() {
  const e = evolving(10);
  const store = storeOf(e.doc);
  function Row() {
    const layer = useLevelDoc().layers.find(l => l.id === e.id);
    return layer ? <SpanBar layer={layer} /> : null;
  }
  const view = render(
    <EditorContext value={store}>
      <Row />
    </EditorContext>,
  );
  const bar = view.container.querySelector<HTMLElement>('.draw-span')!;
  bar.getBoundingClientRect = () =>
    ({ left: 0, width: 90, right: 90, top: 0, bottom: 0, height: 0, x: 0, y: 0 }) as DOMRect;
  const mark = (name: RegExp) => screen.getByRole('button', { name });
  return { ...e, store, mark };
}

describe('the ◆ on the span bar', () => {
  test('one per step; a click goes there; on the current one, its options', () => {
    const { store, frames, mark } = marks();
    expect(screen.getAllByRole('button', { name: /^Étape / })).toHaveLength(2);
    fireEvent.click(mark(/^Étape Fin : image 10/));
    expect(store.getState().frame).toBe(frames[9]);
    expect(mark(/^Étape Fin/).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(mark(/^Étape Fin/));
    const menu = screen.getByRole('menu', { name: 'Étape Fin' });
    expect(within(menu).getByRole('menuitemradio', { name: 'Régulière' })).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'Retirer l’évolution' })).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: 'Supprimer l’étape' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
  });

  test('« Déplacer une étape »: the Fin dragged from 10 to 7, one step; ← moves it a frame', () => {
    const { store, id, frames, mark } = marks();
    const fin = mark(/^Étape Fin/);
    fireEvent.pointerDown(fin, { button: 0, pointerId: 1, clientX: 90 });
    fireEvent.pointerMove(fin, { pointerId: 1, clientX: 70 });
    fireEvent.pointerMove(fin, { pointerId: 1, clientX: 60 });
    fireEvent.pointerUp(fin, { pointerId: 1 });
    fireEvent.click(fin); // the click after the drag: nothing
    const keys = () => levelDoc(store.getState()).layers.find(l => l.id === id)!.motion!.keys;
    expect(keys()[1].frame).toBe(frames[6]);
    expect(store.getState().history.past).toHaveLength(1);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.keyDown(mark(/^Étape Fin/), { key: 'ArrowLeft' });
    expect(keys()[1].frame).toBe(frames[5]);
  });
});

describe('« Mixer dans l’animation » of an evolving layer', () => {
  test('from a frame between two steps: each frame’s cell gets the layer at its state there', () => {
    const e = evolving(10);
    const store = storeOf(e.doc);
    on(store, e.frames[9]);
    store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 90, 0));
    store.getState().set({ frame: e.frames[4], frameKeys: { a: e.frames[0], b: e.frames[9] } });
    render(
      <EditorContext value={store}>
        <div role="menu" aria-label="Calque">
          <LayerFrameItems ids={[e.id]} onDone={() => {}} />
        </div>
      </EditorContext>,
    );
    fireEvent.click(screen.getByRole('menuitem', { name: /^Mixer dans l’animation/ }));
    const doc = levelDoc(store.getState());
    expect(doc.layers.some(l => l.id === e.id)).toBe(false);
    const cells = doc.layers.find(l => l.id === framesLayer(doc))!;
    if (cells.kind !== 'frames') throw new Error('an animated layer');
    const xOf = (f: string) => doc.stamps[cells.cells[f].stamps[0]].element.t.x;
    // in the animated layer's plane: the way from the Début, 90 px over nine frames
    expect(xOf(e.frames[9]) - xOf(e.frames[0])).toBeCloseTo(90);
    expect(xOf(e.frames[3]) - xOf(e.frames[0])).toBeCloseTo(30);
  });
});
