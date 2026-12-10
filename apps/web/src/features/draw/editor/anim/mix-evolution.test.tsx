// @vitest-environment happy-dom
// « Mixer » and « Mixer dans l'animation » of an evolving layer, told apart (spec « Animation : plages et mixage dans
// les images », « Composition : mixer et figer »; add-draw-motion decision 38): « Mixer dans l'animation (images …) »
// under « Animation », « Mixer en une animation… » (Ctrl+E) under « Calque », each with its tooltip; the first draws
// the layer's state of every frame of its evolution whatever the scope (no « Aussi sur »), the second asks first, saying
// the evolution is kept frame by frame but no longer edited as one.
import { framesOf, layerById, makeText, translateLayers, type DrawDocument, type Id } from '@slopesque/draw';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { LayersPanel } from '../layers/LayersPanel';
import { BakeHost } from '../levels/BakeConfirm';
import { EditorContext } from '../store/context';
import { frameDoc, levelDoc } from '../store/levels';
import type { EditorStore } from '../store/state';
import { plus, storeOf } from '../test/docs';
import { fakeRenderer } from '../test/fake-engine';
import { evolving } from '../test/levels';
import { AlsoChip } from './AlsoChip';

const on = (store: EditorStore, f: Id) => store.getState().set({ frame: f, frameKeys: { a: f, b: f } });

/** An animation of 10 frames whose rectangle moves 300 px from the first to the last, a text; on frame 5, the scope
 *  « Sélection » of that frame alone. */
function mount() {
  const e = evolving(10);
  const t = makeText(
    e.doc,
    { text: 'LOL', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
    { x: 400, y: 500 },
  );
  const fake = fakeRenderer();
  const store = storeOf(plus(e.doc, t), undefined, fake.renderer);
  on(store, e.frames[9]);
  store.getState().apply(translateLayers(frameDoc(store.getState()), [e.id], 300, 0));
  on(store, e.frames[4]);
  render(
    <EditorContext value={store}>
      <LayersPanel pill={false} />
      <AlsoChip narrow={false} />
      <BakeHost />
    </EditorContext>,
  );
  return { store, id: e.id, text: t.id, frames: e.frames, name: layerById(e.doc, e.id)!.name };
}

const row = (name: string) => screen.getAllByRole('listitem').find(r => r.textContent?.startsWith(name))!;
const openMenu = (name: string) =>
  fireEvent.click(within(row(name)).getByRole('button', { name: 'Actions du calque' }));
const section = (title: string) => within(screen.getByRole('group', { name: title }));
const tipOf = (item: HTMLElement) => document.getElementById(item.getAttribute('aria-describedby') ?? '')?.textContent;

describe('« Mixer » and « Mixer dans l’animation » of an evolving layer', () => {
  test('two entries, two sections, two tooltips', () => {
    const { store, id, text, name } = mount();
    act(() => store.getState().select([id, text]));
    openMenu(name);
    const into = section('Animation').getByRole('menuitem', {
      name: 'Mixer dans l’animation (image 5 ; évolutions entières)',
    });
    expect(tipOf(into)).toContain('son état sur chaque image de son évolution');
    const mix = section('Calque').getByRole('menuitem', { name: /^Mixer en une animation…/ });
    expect(tipOf(mix)).toBe(
      'Fait un seul calque animé des calques choisis : l’évolution y est gardée, figée image par image',
    );
  });

  test('« Mixer dans l’animation » from one frame: every frame of its evolution has its state, no « Aussi sur »', () => {
    const { store, id, frames, name } = mount();
    openMenu(name);
    fireEvent.click(section('Animation').getByRole('menuitem', { name: 'Mixer dans l’animation (toutes les images)' }));
    const doc: DrawDocument = levelDoc(store.getState());
    expect(doc.layers.some(l => l.id === id)).toBe(false);
    const anim = doc.layers.find(l => l.kind === 'frames');
    if (anim?.kind !== 'frames') throw new Error('an animated layer');
    const xs = framesOf(doc).map(f => doc.stamps[anim.cells[f.id].stamps[0]].element.t.x);
    expect(xs[9] - xs[0]).toBeCloseTo(300);
    expect(xs[4] - xs[0]).toBeCloseTo(4 * (300 / 9));
    expect(frames).toHaveLength(10);
    expect(screen.queryByRole('group', { name: 'Aussi sur' })).toBeNull();
  });

  test('« Mixer en une animation… »: the confirmation says the evolution is kept but no longer edited as one', async () => {
    const { store, id, text, name } = mount();
    act(() => store.getState().select([id, text]));
    openMenu(name);
    fireEvent.click(section('Calque').getByRole('menuitem', { name: /^Mixer en une animation…/ }));
    const ask = await waitFor(() => screen.getByRole('alertdialog'));
    expect(ask.textContent).toContain('Mixer en une animation ?');
    expect(ask.textContent).toContain('L’évolution sera gardée, figée image par image : elle ne se modifiera plus');
    expect(ask.textContent).toMatch(/10 images, ≈ \d+ Ko/);
    fireEvent.click(within(ask).getByRole('button', { name: 'Mixer' }));
    await waitFor(() => expect(levelDoc(store.getState()).layers.some(l => l.id === id)).toBe(false));
    const made = layerById(levelDoc(store.getState()), store.getState().selection[0])!;
    expect(made).toMatchObject({ kind: 'frames', motion: null });
  });
});
