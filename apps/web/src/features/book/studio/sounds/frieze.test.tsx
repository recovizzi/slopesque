// @vitest-environment happy-dom
// The frieze of the Sons tab and the Page tab's slots (openspec add-book-app, book-app « Poser les sons sur les
// pages »; F-172, F-173, F-175, F-178): a sound — or « Silence » — chosen then a page touched;
// carried from the list, or a mark carried to another page (the pointer; Échap cancels the carry); a mark moved by ← →, taken off by Suppr and
// by ✕; Échap lets the choice go; a click on a page opens it; « Tout voir »; the left page in dashes when the right one
// wins in landscape; the Page tab's two slots and what is heard; « Écouter depuis cette page »; a page removed with
// its cues, then its sound deleted: undone in turn, the sound and then the page come back with their cues.
import { markOf, putMark, SILENCE } from '@slopesque/book';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { undoStructure } from '../../session/history';
import { remove } from '../../session/structure';
import { dropSound } from '@slopesque/book';
import { editPlan } from './model';
import { given, openBook, renderSounds, sessions, SOUND_IDS } from './test-support';

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

// the square book: C1, pages 1 to 4, C4 — spreads [C1] [1] [2 | 3] [4] [C4]
async function ready() {
  const o = await openBook(fakeKit().kit);
  const forest = given(o.live, 'ambiance', 'Forêt', SOUND_IDS[0]);
  const gull = given(o.live, 'effect', 'Mouette', SOUND_IDS[1]);
  const id = (i: number) => o.b.pages[i].id;
  const mark = (i: number, track: 'ambiance' | 'effect') => markOf(o.live.s.getState().book.sound, id(i), track);
  return { ...o, forest, gull, id, mark };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('putting sounds on pages', () => {
  it('a sound chosen, then a page touched; « Silence » the same; Échap lets a choice go', async () => {
    const o = await ready();
    renderSounds(o);
    await userEvent.click(button('Choisir Forêt pour le poser sur une page'));
    expect(screen.getByText(/Touche une page pour y poser « Forêt »/)).toBeTruthy();
    await userEvent.click(button('Poser sur la page 2'));
    expect(o.mark(2, 'ambiance')).toBe(o.forest.id);
    expect(screen.queryByText(/Touche une page/)).toBeNull();
    await userEvent.click(button('Choisir Mouette pour le poser sur une page'));
    await userEvent.click(button('Poser sur la page 3'));
    expect(o.mark(3, 'effect')).toBe(o.gull.id);
    await userEvent.click(button('Choisir « Silence » pour le poser sur une page'));
    await userEvent.click(button('Poser sur la page 4'));
    expect(o.mark(4, 'ambiance')).toBe(SILENCE);
    await userEvent.click(button('Choisir Forêt pour le poser sur une page'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText(/Touche une page/)).toBeNull();
    // with nothing chosen, a page of the frieze opens it
    await userEvent.click(button('Ouvrir la page 4'));
    expect(o.live.s.getState().current).toBe(o.id(4));
  });

  it('a mark moved by ← → keeps the focus; Suppr takes it off; so does its ✕', async () => {
    const o = await ready();
    editPlan(o.live, p => putMark(putMark(p, o.id(2), o.forest.id), o.id(1), o.gull.id));
    renderSounds(o);
    button('Forêt, ambiance sur la page 2').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(o.mark(3, 'ambiance')).toBe(o.forest.id);
    expect(o.mark(2, 'ambiance')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(button('Forêt, ambiance sur la page 3')));
    await userEvent.keyboard('{Delete}');
    expect(o.mark(3, 'ambiance')).toBeNull();
    await userEvent.click(button('Retirer Mouette de la page 1'));
    expect(o.live.s.getState().book.sound.cues).toEqual([]);
  });

  it('the focus goes to a moved mark once: a later change of the sounds leaves it where it is', async () => {
    const o = await ready();
    editPlan(o.live, p => putMark(p, o.id(2), o.forest.id));
    renderSounds(o);
    button('Forêt, ambiance sur la page 2').focus();
    await userEvent.keyboard('{ArrowRight}');
    await waitFor(() => expect(document.activeElement).toBe(button('Forêt, ambiance sur la page 3')));
    const fade = screen.getByRole('slider', { name: 'Fondu entre deux ambiances' });
    fade.focus();
    fireEvent.change(fade, { target: { value: '4' } });
    expect(o.live.s.getState().book.sound.crossfadeMs).toBe(4000);
    expect(document.activeElement).toBe(fade);
  });

  it('carried by the pointer: a sound of the list onto a page, a mark to another page', async () => {
    const o = await ready();
    editPlan(o.live, p => putMark(p, o.id(1), o.gull.id));
    renderSounds(o);
    const at = (i: number) => document.querySelector(`[data-frieze-page="${o.id(i)}"]`);
    let under = at(2);
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => under });
    const carry = (el: Element) => {
      fireEvent.pointerDown(el, { pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(window, { clientX: 40, clientY: 10 });
      fireEvent.pointerUp(window, { clientX: 40, clientY: 10 });
    };
    act(() => carry(button('Choisir Forêt pour le poser sur une page')));
    expect(o.mark(2, 'ambiance')).toBe(o.forest.id);
    under = at(4);
    act(() => carry(button('Mouette, bruitage sur la page 1')));
    expect(o.mark(4, 'effect')).toBe(o.gull.id);
    expect(o.mark(1, 'effect')).toBeNull();
    // let go outside the frieze: nothing
    under = null;
    act(() => carry(button('Mouette, bruitage sur la page 4')));
    expect(o.mark(4, 'effect')).toBe(o.gull.id);
  });

  it('Escape cancels a carry: nothing put, letting go after does nothing', async () => {
    const o = await ready();
    renderSounds(o);
    const under = document.querySelector(`[data-frieze-page="${o.id(2)}"]`);
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => under });
    const handle = button('Choisir Forêt pour le poser sur une page');
    act(() => {
      fireEvent.pointerDown(handle, { pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(window, { clientX: 40, clientY: 10 });
    });
    expect(document.querySelector('.mph-fz-ghost')).not.toBeNull();
    act(() => void fireEvent.keyDown(document.body, { key: 'Escape' }));
    expect(document.querySelector('.mph-fz-ghost')).toBeNull();
    act(() => void fireEvent.pointerUp(window, { clientX: 40, clientY: 10 }));
    expect(o.mark(2, 'ambiance')).toBeNull();
  });

  it('the tracks: the left page in dashes when the right one wins in landscape; « Tout voir »', async () => {
    const o = await ready();
    const sea = given(o.live, 'ambiance', 'Mer', SOUND_IDS[2]);
    editPlan(o.live, p => putMark(putMark(p, o.id(1), o.forest.id), o.id(3), sea.id));
    renderSounds(o);
    const amb = (i: number) => document.querySelector(`[data-frieze-page="${o.id(i)}"] .mph-fz-amb`)!;
    expect(amb(0).classList.contains('is-none')).toBe(true);
    expect(amb(1).classList.contains('is-start')).toBe(true);
    expect(amb(2).classList.contains('is-shadowed')).toBe(true);
    expect(amb(2).getAttribute('title')).toBe('Forêt — en paysage, la page de droite l’emporte');
    expect(amb(4).classList.contains('is-shadowed')).toBe(false);
    await userEvent.click(button('Tout voir'));
    expect(document.querySelector('.mph-frieze')!.classList.contains('is-all')).toBe(true);
  });
});

// the Page tab's two slots (the Sons tab's page-turn choice is a combobox too)
const slots = () => screen.getAllByRole('combobox').filter(c => c.getAttribute('aria-label') !== 'Bruit de page');

describe('the Page tab’s sounds', () => {
  it('its two slots, what is heard, « Écouter depuis cette page »', async () => {
    const o = await ready();
    const onPreview = vi.fn();
    renderSounds(o, { onPreview });
    act(() => o.live.s.getState().set({ current: o.id(2) }));
    const [ambiance, effect] = slots();
    await userEvent.selectOptions(ambiance, 'Forêt');
    await userEvent.selectOptions(effect, 'Mouette');
    expect(o.mark(2, 'ambiance')).toBe(o.forest.id);
    expect(o.mark(2, 'effect')).toBe(o.gull.id);
    expect(screen.getByText(/On entend : Forêt \(commence ici\)/)).toBeTruthy();
    act(() => o.live.s.getState().set({ current: o.id(4) }));
    expect(screen.getByText(/On entend : Forêt \(depuis la page 2\)/)).toBeTruthy();
    await userEvent.selectOptions(slots()[0], 'Silence');
    expect(o.mark(4, 'ambiance')).toBe(SILENCE);
    await userEvent.click(screen.getAllByRole('button', { name: 'Écouter depuis cette page' })[0]);
    expect(onPreview).toHaveBeenCalledWith(o.id(4));
  });
});

it('a page removed with its cues, then its sound deleted: undone in turn, the sound, then the page', async () => {
  const o = await ready();
  editPlan(o.live, p => putMark(putMark(p, o.id(3), o.forest.id), o.id(3), o.gull.id));
  const page = o.id(3);
  const cue = { pageId: page, ambianceSoundId: o.forest.id, silence: false, effectSoundId: o.gull.id };
  expect(await remove(o.live, page)).toBe(true);
  editPlan(o.live, p => dropSound(p, o.gull.id));
  expect(o.live.s.getState().book.sound.cues).toEqual([]);
  expect(await undoStructure(o.live)).toBe(true);
  expect(o.live.s.getState().book.sound.sounds.map(s => s.id)).toEqual([o.forest.id, o.gull.id]);
  expect(o.live.s.getState().book.sound.cues).toEqual([]);
  expect(await undoStructure(o.live)).toBe(true);
  expect(o.live.s.getState().book.sound.cues).toEqual([cue]);
});
