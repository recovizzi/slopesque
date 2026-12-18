import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND_PLAN, type SoundPlan } from '../schema/sound.js';
import {
  addSound,
  changeSound,
  choosePageTurn,
  clearMark,
  markOf,
  moveMark,
  PAGE_TURN_NONE,
  PAGE_TURN_RUSTLE,
  pageTurnOf,
  putMark,
  SILENCE,
  soundsBytes,
  trackOf,
} from './edit.js';
import { friezeOf, hearingAt } from './frieze.js';
import { dropSound, soundIssues } from './rules.js';
import { book, sound, ulid } from '../test-support.js';

const forest = { ...sound('ambiance', ulid(10)), name: 'Forêt' };
const sea = { ...sound('ambiance', ulid(11)), name: 'Mer', bytes: 2_000_000 };
const gull = sound('effect', ulid(12));
const plan: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [forest, sea, gull] };
// the cover, 12 interior pages, the back cover: spreads [_, C1] [_, 1] [2, 3] … [12, _] [C4, _]
const refs = Array.from({ length: 14 }, (_, i) => ({ ...book().pages[1], id: ulid(13 + i) }));
const b = { pages: refs };
const ids = refs.map(p => p.id);
const valid = (p: SoundPlan) => expect(soundIssues(p, new Set(ids))).toEqual([]);

describe('putting marks on pages (putMark, clearMark, moveMark)', () => {
  it('an ambience, « Silence » and an effect: each on its track, one per page', () => {
    let p = putMark(plan, ids[2], forest.id);
    p = putMark(p, ids[2], gull.id);
    expect(markOf(p, ids[2], 'ambiance')).toBe(forest.id);
    expect(markOf(p, ids[2], 'effect')).toBe(gull.id);
    expect(p.cues).toHaveLength(1);
    p = putMark(p, ids[2], SILENCE);
    expect(p.cues[0]).toMatchObject({ ambianceSoundId: null, silence: true, effectSoundId: gull.id });
    p = putMark(p, ids[2], sea.id);
    expect(p.cues[0]).toMatchObject({ ambianceSoundId: sea.id, silence: false });
    valid(p);
  });
  it('refuses a sound the book lacks, and changes nothing for the same mark', () => {
    expect(putMark(plan, ids[2], ulid(30))).toBe(plan);
    const p = putMark(plan, ids[2], forest.id);
    expect(putMark(p, ids[2], forest.id)).toBe(p);
    expect(trackOf(plan, SILENCE)).toBe('ambiance');
    expect(trackOf(plan, gull.id)).toBe('effect');
    expect(trackOf(plan, 'nope')).toBeNull();
  });
  it('a track emptied: the cue goes once nothing is left', () => {
    let p = putMark(putMark(plan, ids[3], forest.id), ids[3], gull.id);
    p = clearMark(p, ids[3], 'ambiance');
    expect(p.cues).toEqual([{ pageId: ids[3], ambianceSoundId: null, silence: false, effectSoundId: gull.id }]);
    p = clearMark(p, ids[3], 'effect');
    expect(p.cues).toEqual([]);
    expect(clearMark(p, ids[3], 'effect')).toBe(p);
  });
  it('a mark moved takes the place of what the other page had on its track, its other track kept', () => {
    let p = putMark(plan, ids[2], forest.id);
    p = putMark(putMark(p, ids[5], sea.id), ids[5], gull.id);
    p = moveMark(p, ids[2], ids[5], 'ambiance');
    expect(markOf(p, ids[2], 'ambiance')).toBeNull();
    expect(markOf(p, ids[5], 'ambiance')).toBe(forest.id);
    expect(markOf(p, ids[5], 'effect')).toBe(gull.id);
    expect(p.cues).toHaveLength(1);
    expect(moveMark(p, ids[5], ids[5], 'ambiance')).toBe(p);
    expect(moveMark(p, ids[1], ids[4], 'effect')).toBe(p);
    valid(p);
  });
});

describe('the sounds of the book', () => {
  it('added once, changed by id, weighed', () => {
    const one = addSound(EMPTY_SOUND_PLAN, forest);
    expect(addSound(one, forest)).toBe(one);
    const renamed = changeSound(one, forest.id, { name: 'Bois', volume: 0.5 });
    expect(renamed.sounds[0]).toMatchObject({ name: 'Bois', volume: 0.5, kind: 'ambiance' });
    expect(changeSound(one, ulid(30), { name: 'x' })).toBe(one);
    expect(soundsBytes(plan)).toBe(forest.bytes + sea.bytes + gull.bytes);
  });
});

describe('the frieze (friezeOf) and what a page hears (hearingAt)', () => {
  const placed = [
    [2, forest.id],
    [8, sea.id],
    [5, SILENCE],
    [3, gull.id],
  ] as const;
  const p = placed.reduce<SoundPlan>((q, [slot, mark]) => putMark(q, ids[slot], mark), plan);
  const pages = friezeOf(p, b.pages)
    .flatMap(s => [s.left, s.right])
    .filter(x => x !== null);
  const at = (slot: number) => pages.find(x => x.slot === slot)!;

  it('groups the pages by spread, each page once', () => {
    const spreads = friezeOf(p, b.pages);
    expect(spreads[0]).toMatchObject({ left: null, right: { slot: 0 } });
    expect(spreads[2]).toMatchObject({ left: { slot: 2 }, right: { slot: 3 } });
    expect(pages.map(x => x.slot)).toEqual(ids.map((_, i) => i));
  });
  it('nothing before the first ambience, then each one to the page before the next cue', () => {
    expect(at(1)).toMatchObject({ ambiance: null, silence: false, starts: false });
    expect(at(2)).toMatchObject({ ambiance: forest.id, starts: true });
    expect(at(4)).toMatchObject({ ambiance: forest.id, starts: false });
    expect(at(5)).toMatchObject({ ambiance: null, silence: true, starts: true });
    expect(at(7)).toMatchObject({ ambiance: null, silence: true });
    expect(at(13)).toMatchObject({ ambiance: sea.id, starts: false });
    expect(at(3).effect).toBe(gull.id);
  });
  it('dashes the left page of a spread whose right page plays something else', () => {
    // spread [4, 5]: Forêt on 4, « Silence » from 5; spread [8, 9]: Mer on both
    expect(at(4).shadowed).toBe(true);
    expect(at(8).shadowed).toBe(false);
    expect(at(5).shadowed).toBe(false);
    const q = putMark(p, ids[7], forest.id); // spread [6, 7]: Silence on 6, Forêt from 7 — 6 plays nothing
    expect(friezeOf(q, b.pages)[4].left).toMatchObject({ slot: 6, silence: true, shadowed: false });
  });
  it('the Page tab: an ambience and where it starts, a silence, nothing yet', () => {
    expect(hearingAt(p, b.pages, 3)).toEqual({ kind: 'ambiance', soundId: forest.id, from: 2 });
    expect(hearingAt(p, b.pages, 6)).toEqual({ kind: 'silence', from: 5 });
    expect(hearingAt(p, b.pages, 0)).toEqual({ kind: 'none' });
  });
});

describe('the page turn’s sound (pageTurnOf, choosePageTurn)', () => {
  const door = { ...sound('effect', ulid(1)), name: 'Porte', durationS: 1.2 };
  const wood = sound('ambiance', ulid(3));
  const own: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [door, wood] };

  it('is chosen among none, the rustle and the book’s sounds (any kind); an unknown sound refused', () => {
    const rustle = choosePageTurn(own, PAGE_TURN_RUSTLE);
    expect(rustle).toMatchObject({ pageTurnSound: true, pageTurnSoundId: null });
    const chosen = choosePageTurn(rustle, door.id);
    expect(chosen).toMatchObject({ pageTurnSound: true, pageTurnSoundId: door.id });
    expect(pageTurnOf(chosen)).toBe(door.id);
    expect(pageTurnOf(choosePageTurn(chosen, wood.id))).toBe(wood.id);
    expect(choosePageTurn(chosen, PAGE_TURN_NONE)).toMatchObject({ pageTurnSound: false, pageTurnSoundId: null });
    expect(choosePageTurn(chosen, ulid(9))).toBe(chosen);
    expect(choosePageTurn(chosen, door.id)).toBe(chosen);
  });

  it('is kept when its sound is replaced or compressed again; back to the rustle when it is deleted', () => {
    const chosen = choosePageTurn(own, door.id);
    expect(changeSound(chosen, door.id, { durationS: 30, quality: 'light' }).pageTurnSoundId).toBe(door.id);
    expect(dropSound(chosen, wood.id).pageTurnSoundId).toBe(door.id);
    expect(dropSound(chosen, door.id)).toMatchObject({ pageTurnSound: true, pageTurnSoundId: null });
  });
});
