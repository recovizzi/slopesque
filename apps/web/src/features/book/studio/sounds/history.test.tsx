// @vitest-environment happy-dom
// The sounds' changes in the structure's history (openspec add-book-app, book-app « Poser les sons sur les pages »,
// « Structure du livre »; F-172, F-175): each kind of change — import, replace, rename, relative volume, placed on a
// page, moved, taken off, the crossfade, the page-turn noise and its sound, delete — one step, undone and redone; a
// slider moved makes one step; a deleted sound comes back whole, its file still in the book; undoing a change of the
// sounds leaves the page open where it is, a change of the structure before it still opens its page again; Ctrl+Z /
// Ctrl+Y and Ctrl+Maj+Z in the Sons tab (not in a field being typed in), « Annuler (pages) » / « Rétablir (pages) ».
import {
  changeSound,
  choosePageTurn,
  clearMark,
  dropSound,
  moveMark,
  putMark,
  type Book,
  type SoundPlan,
} from '@slopesque/book';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeKit } from '../../../draw/editor/test/fake-engine';
import { StructureHistory, structureKeys } from '../pages/StructureHistory';
import { MERGE_MS, redoStructure, undoStructure } from '../../session/history';
import { StudioProvider } from '../../session/state';
import { remove } from '../../session/structure';
import { makeSound } from './import';
import { editPlan } from './model';
import { fakeCodec, given, openBook, renderSounds, sessions, SOUND_IDS } from './test-support';

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  await Promise.all(sessions.splice(0).map(l => l.close()));
});

type Opened = Awaited<ReturnType<typeof openBook>>;

/** A book with « Forêt » on page 2 and « Mouette » on page 3. */
async function ready() {
  const o = await openBook(fakeKit().kit);
  const forest = given(o.live, 'ambiance', 'Forêt', SOUND_IDS[0]);
  const gull = given(o.live, 'effect', 'Mouette', SOUND_IDS[1]);
  const id = (i: number) => o.b.pages[i].id;
  editPlan(o.live, p => putMark(putMark(p, id(2), forest.id), id(3), gull.id));
  return { ...o, forest, gull, id };
}

const plan = (o: Opened): SoundPlan => o.live.s.getState().book.sound;
const steps = (o: Opened) => o.live.s.getState().undo.length;

/** A sound made by the import (its file compressed and kept in the book). */
const imported = (o: Opened, name: string, replace: string | null = null) =>
  makeSound(
    o.live,
    o.assets,
    fakeCodec(),
    { durationS: 3, channels: [new Float32Array(4)] },
    { name, kind: 'effect', quality: 'normal', replace },
    {},
  );

describe('the sounds in the structure’s history', () => {
  const changes: [string, (o: Awaited<ReturnType<typeof ready>>) => unknown][] = [
    ['import', o => imported(o, 'Porte')],
    ['replace', o => imported(o, 'Mouette', o.gull.id)],
    ['rename', o => editPlan(o.live, p => changeSound(p, o.forest.id, { name: 'Bois' }))],
    ['relative volume', o => editPlan(o.live, p => changeSound(p, o.gull.id, { volume: 0.5 }), `volume:${o.gull.id}`)],
    ['placed on a page', o => editPlan(o.live, p => putMark(p, o.id(4), o.gull.id))],
    ['moved to another page', o => editPlan(o.live, p => moveMark(p, o.id(2), o.id(1), 'ambiance'))],
    ['taken off a page', o => editPlan(o.live, p => clearMark(p, o.id(3), 'effect'))],
    ['crossfade', o => editPlan(o.live, p => ({ ...p, crossfadeMs: 4500 }), 'crossfade')],
    ['page-turn noise', o => editPlan(o.live, p => ({ ...p, pageTurnSound: !p.pageTurnSound }))],
    ['page-turn sound', o => editPlan(o.live, p => choosePageTurn(p, o.gull.id))],
    ['delete', o => editPlan(o.live, p => dropSound(p, o.gull.id))],
  ];

  it.each(changes)('%s: one step, undone then redone', async (_, change) => {
    const o = await ready();
    const before = plan(o);
    const n = steps(o);
    await change(o);
    const after = plan(o);
    expect(after).not.toEqual(before);
    expect(steps(o)).toBe(n + 1);
    expect(await undoStructure(o.live)).toBe(true);
    expect(plan(o)).toEqual(before);
    expect(o.live.s.getState().bookDirty).toBe(true);
    expect(await redoStructure(o.live)).toBe(true);
    expect(plan(o)).toEqual(after);
    expect(o.live.s.getState().redo).toHaveLength(0);
  });

  it('a slider moved makes one step; the same setting later, or another one, a new step', async () => {
    const o = await ready();
    vi.useFakeTimers({ toFake: ['Date'] });
    const n = steps(o);
    const fade = (ms: number) => editPlan(o.live, p => ({ ...p, crossfadeMs: ms }), 'crossfade');
    fade(500);
    vi.advanceTimersByTime(200);
    fade(1000);
    vi.advanceTimersByTime(200);
    fade(1500);
    expect(steps(o)).toBe(n + 1);
    editPlan(o.live, p => ({ ...p, defaultVolume: 0.3 }), 'start-volume');
    expect(steps(o)).toBe(n + 2);
    vi.advanceTimersByTime(MERGE_MS + 1);
    editPlan(o.live, p => ({ ...p, defaultVolume: 0.4 }), 'start-volume');
    expect(steps(o)).toBe(n + 3);
    await undoStructure(o.live);
    await undoStructure(o.live);
    expect(plan(o).defaultVolume).not.toBe(0.3);
    await undoStructure(o.live);
    expect(plan(o).crossfadeMs).toBe(2000);
  });

  it('a deleted sound comes back whole — its file, its pages —, its file kept in the book', async () => {
    const o = await ready();
    const door = await imported(o, 'Porte');
    editPlan(o.live, p => putMark(putMark(p, o.id(1), door.id), o.id(4), door.id));
    const before = plan(o);
    editPlan(o.live, p => dropSound(p, door.id));
    expect(plan(o).sounds.some(s => s.id === door.id)).toBe(false);
    await o.live.saver.flush();
    expect(await o.store.asset(o.b.book.id, door.assetId)).not.toBeNull();
    expect(await undoStructure(o.live)).toBe(true);
    expect(plan(o)).toEqual(before);
    expect(plan(o).sounds.find(s => s.id === door.id)).toEqual(door);
    await o.live.saver.flush();
    const read = await o.store.open(o.b.book.id);
    expect(read.ok && read.book.sound.cues.filter(c => c.effectSoundId === door.id)).toHaveLength(2);
    expect(await o.store.asset(o.b.book.id, door.assetId)).not.toBeNull();
  });

  it('undoing a change of the sounds leaves the page open; a change of the structure opens its page again', async () => {
    const o = await ready();
    const at = (id: string) => act(() => o.live.s.getState().set({ current: id }));
    at(o.id(4));
    expect(await remove(o.live, o.id(3))).toBe(true);
    editPlan(o.live, p => changeSound(p, o.forest.id, { name: 'Bois' }));
    at(o.id(1));
    expect(await undoStructure(o.live)).toBe(true);
    expect(plan(o).sounds[0].name).toBe('Forêt');
    expect(o.live.s.getState().current).toBe(o.id(1));
    expect(await undoStructure(o.live)).toBe(true);
    expect((o.live.s.getState().book as Book).pages.map(p => p.id)).toContain(o.id(3));
    expect(o.live.s.getState().current).toBe(o.id(4));
    expect(plan(o).cues.some(c => c.pageId === o.id(3) && c.effectSoundId === o.gull.id)).toBe(true);
  });
});

describe('its keys and buttons', () => {
  it('Ctrl+Z in the Sons tab undoes a change of the sounds, Ctrl+Y and Ctrl+Maj+Z redo it', async () => {
    const o = await ready();
    renderSounds(o);
    act(() => void editPlan(o.live, p => changeSound(p, o.forest.id, { name: 'Bois' })));
    screen.getByRole('button', { name: 'Tout voir' }).focus();
    const press = async (keys: string, name: string) => {
      await userEvent.keyboard(keys);
      await waitFor(() => expect(plan(o).sounds[0].name).toBe(name));
    };
    await press('{Control>}z{/Control}', 'Forêt');
    await press('{Control>}y{/Control}', 'Bois');
    await press('{Control>}z{/Control}', 'Forêt');
    await press('{Control>}{Shift>}z{/Shift}{/Control}', 'Bois');
  });

  it('in a field being typed in, Ctrl+Z stays the field’s', async () => {
    const o = await ready();
    render(
      <section aria-label="Pages" onKeyDown={structureKeys(o.live)}>
        <input aria-label="Nom" />
        <input aria-label="Fondu" type="range" />
      </section>,
    );
    editPlan(o.live, p => changeSound(p, o.forest.id, { name: 'Bois' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), '{Control>}z{/Control}');
    expect(plan(o).sounds[0].name).toBe('Bois');
    screen.getByRole('slider', { name: 'Fondu' }).focus();
    await userEvent.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(plan(o).sounds[0].name).toBe('Forêt'));
  });

  it('« Annuler (pages) » and « Rétablir (pages) » undo and redo a change of the sounds', async () => {
    const o = await ready();
    render(
      <StudioProvider value={o.live.s}>
        <StructureHistory live={o.live} />
      </StudioProvider>,
    );
    act(() => void editPlan(o.live, p => dropSound(p, o.forest.id)));
    await userEvent.click(screen.getByRole('button', { name: 'Annuler (pages)' }));
    expect(plan(o).sounds.map(s => s.name)).toEqual(['Forêt', 'Mouette']);
    await userEvent.click(screen.getByRole('button', { name: 'Rétablir (pages)' }));
    expect(plan(o).sounds.map(s => s.name)).toEqual(['Mouette']);
  });
});
