import { describe, expect, it } from 'vitest';
import { EMPTY_SOUND_PLAN, type PageSoundCue, type SoundPlan } from '../schema/sound.js';
import { BookManifestSchema } from '../schema/manifest.js';
import { manifest, sound, ulid } from '../test-support.js';
import { choosePageTurn } from './edit.js';
import { manifestSound } from './manifest.js';
import { EMPTY_QUEUE, enqueueEffect, nextEffect, type EffectQueue } from './queue.js';
import { ambianceAt, ambianceSpans, soundsForSpread, type SlotCue } from './timeline.js';

const cue = (pageIndex: number, o: Partial<SlotCue> = {}): SlotCue => ({
  pageIndex,
  ambiance: null,
  silence: false,
  effect: null,
  ...o,
});
// a book of 12 interior pages: the cover 0, pages 1…12, the back cover 13
const BACK = 13;

describe('the ambience timeline (ambianceAt)', () => {
  const cues = [cue(2, { ambiance: 'forest' }), cue(8, { ambiance: 'waves' }), cue(10, { effect: 'gull' })];
  it('is silent before the first ambience', () => {
    expect(ambianceAt(cues, 0)).toEqual({ id: null, from: null });
    expect(ambianceAt(cues, 1)).toEqual({ id: null, from: null });
  });
  it('covers from its page to the page before the next ambience', () => {
    for (const p of [2, 3, 7]) expect(ambianceAt(cues, p)).toEqual({ id: 'forest', from: 2 });
    expect(ambianceAt(cues, 8)).toEqual({ id: 'waves', from: 8 });
  });
  it('lasts to the back cover, an effect cue changing nothing', () => {
    expect(ambianceAt(cues, 10).id).toBe('waves');
    expect(ambianceAt(cues, BACK)).toEqual({ id: 'waves', from: 8 });
  });
  it('« Silence » ends it until the next ambience', () => {
    const s = [cue(2, { ambiance: 'forest' }), cue(5, { silence: true }), cue(9, { ambiance: 'forest' })];
    expect(ambianceAt(s, 4).id).toBe('forest');
    expect(ambianceAt(s, 5)).toEqual({ id: null, from: 5 });
    expect(ambianceAt(s, 8)).toEqual({ id: null, from: 5 });
    expect(ambianceAt(s, 9)).toEqual({ id: 'forest', from: 9 });
  });
  it('reads the cues in any order', () => {
    const shuffled = [cue(8, { ambiance: 'waves' }), cue(2, { ambiance: 'forest' })];
    expect(ambianceAt(shuffled, 7).id).toBe('forest');
  });
  it('a cover cue plays on the closed book and on', () => {
    const c = [cue(0, { ambiance: 'night' })];
    expect(ambianceAt(c, 0).id).toBe('night');
    expect(ambianceAt(c, BACK).id).toBe('night');
  });
});

describe('the sounds of a place (soundsForSpread)', () => {
  it('in landscape, the right page wins and the effects come left then right', () => {
    const cues = [cue(6, { ambiance: 'forest', effect: 'gull' }), cue(7, { ambiance: 'rain', effect: 'thunder' })];
    expect(soundsForSpread(cues, [6, 7])).toEqual({ ambiance: 'rain', effects: ['gull', 'thunder'] });
  });
  it('in portrait, the page alone: its left page is heard there', () => {
    const cues = [cue(6, { ambiance: 'forest' }), cue(7, { ambiance: 'rain' })];
    expect(soundsForSpread(cues, [6]).ambiance).toBe('forest');
    expect(soundsForSpread(cues, [7]).ambiance).toBe('rain');
  });
  it('a spread of one page (the first, the last) and a closed cover', () => {
    const cues = [cue(0, { effect: 'hello' }), cue(1, { ambiance: 'forest' }), cue(BACK, { effect: 'night' })];
    expect(soundsForSpread(cues, [0])).toEqual({ ambiance: null, effects: ['hello'] });
    expect(soundsForSpread(cues, [1])).toEqual({ ambiance: 'forest', effects: [] });
    expect(soundsForSpread(cues, [BACK])).toEqual({ ambiance: 'forest', effects: ['night'] });
  });
  it('nothing on screen: nothing heard', () => {
    expect(soundsForSpread([cue(0, { ambiance: 'x' })], [])).toEqual({ ambiance: null, effects: [] });
  });
});

describe('the spans of the timeline (ambianceSpans)', () => {
  it('from each cue to the page before the next one, the last to the back cover', () => {
    const cues = [cue(8, { ambiance: 'waves' }), cue(2, { ambiance: 'forest' }), cue(5, { effect: 'gull' })];
    expect(ambianceSpans(cues, BACK)).toEqual([
      { id: 'forest', from: 2, to: 7 },
      { id: 'waves', from: 8, to: BACK },
    ]);
  });
  it('a silence is a span of its own', () => {
    const cues = [cue(2, { ambiance: 'forest' }), cue(5, { silence: true })];
    expect(ambianceSpans(cues, BACK)).toEqual([
      { id: 'forest', from: 2, to: 4 },
      { id: null, from: 5, to: BACK },
    ]);
  });
});

describe('the effects queue (enqueueEffect)', () => {
  const run = (ids: string[], q: EffectQueue = EMPTY_QUEUE) => ids.reduce((s, id) => enqueueEffect(s, id, 3), q);
  it('keeps the 3 newest waiting: a fourth takes the oldest waiting one out', () => {
    const playing = nextEffect(enqueueEffect(EMPTY_QUEUE, 'A', 3));
    expect(playing).toEqual({ playing: 'A', waiting: [] });
    const q = run(['B', 'C', 'D', 'E'], playing);
    expect(q).toEqual({ playing: 'A', waiting: ['C', 'D', 'E'] });
    expect(nextEffect(q)).toEqual({ playing: 'C', waiting: ['D', 'E'] });
  });
  it('refuses an effect playing or already waiting', () => {
    const q = run(['B'], { playing: 'A', waiting: [] });
    expect(enqueueEffect(q, 'A', 3)).toBe(q);
    expect(enqueueEffect(q, 'B', 3)).toBe(q);
  });
  it('plays them one after the other, then nothing', () => {
    let q = run(['A', 'B']);
    q = nextEffect(q);
    expect(q.playing).toBe('A');
    q = nextEffect(nextEffect(q));
    expect(q).toEqual(EMPTY_QUEUE);
  });
  it('another size of queue', () => {
    expect(['A', 'B', 'C'].reduce((s, id) => enqueueEffect(s, id, 1), EMPTY_QUEUE).waiting).toEqual(['C']);
  });
});

describe('the plan in the manifest (manifestSound)', () => {
  const [cover, p1, p2, back] = [ulid(1), ulid(2), ulid(3), ulid(4)];
  const forest = sound('ambiance', ulid(10));
  const gull = sound('effect', ulid(11));
  const c = (pageId: string, o: Partial<PageSoundCue>): PageSoundCue => ({
    pageId,
    ambianceSoundId: null,
    silence: false,
    effectSoundId: null,
    ...o,
  });
  it('puts the cues on the pages’ slots, sorted, and each sound where it is', () => {
    const plan = {
      ...EMPTY_SOUND_PLAN,
      sounds: [forest, gull],
      cues: [c(back, { effectSoundId: gull.id }), c(p1, { ambianceSoundId: forest.id }), c(ulid(9), { silence: true })],
    };
    const m = manifestSound(plan, [cover, p1, p2, back], s => `sounds/${s.id}.mp3`);
    expect(m?.cues).toEqual([
      { pageIndex: 1, ambiance: forest.id, silence: false, effect: null },
      { pageIndex: 3, ambiance: null, silence: false, effect: gull.id },
    ]);
    expect(m?.sounds).toEqual([
      { id: forest.id, src: `sounds/${forest.id}.mp3`, kind: 'ambiance', volume: forest.volume },
      { id: gull.id, src: `sounds/${gull.id}.mp3`, kind: 'effect', volume: gull.volume },
    ]);
    expect(m?.effectQueueMax).toBe(3);
  });
  it('is null for a book without sound, kept for the page-turn noise alone', () => {
    expect(manifestSound(EMPTY_SOUND_PLAN, [cover], () => 'x')).toBeNull();
    expect(manifestSound({ ...EMPTY_SOUND_PLAN, pageTurnSound: true }, [cover], () => 'x')?.sounds).toEqual([]);
  });
});

describe('the page turn’s sound in the manifest', () => {
  it('is in it; its schema refuses an id naming none of its sounds; an older one without it is refused', () => {
    const door = { ...sound('effect', ulid(1)), name: 'Porte', durationS: 1.2 };
    const plan: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [door, sound('ambiance', ulid(3))] };
    const played = manifestSound(choosePageTurn(plan, door.id), [], s => `f/${s.id}.mp3`);
    expect(played?.pageTurnSoundId).toBe(door.id);
    const m = { ...manifest(), sound: played };
    expect(BookManifestSchema.safeParse(m).success).toBe(true);
    const unknown = BookManifestSchema.safeParse({ ...m, sound: played && { ...played, pageTurnSoundId: 'x' } });
    expect(unknown.success || unknown.error.issues[0]).toMatchObject({
      path: ['sound', 'pageTurnSoundId'],
      message: 'aucun son de sound.sounds',
    });
    const { pageTurnSoundId: _, ...older } = played!;
    expect(BookManifestSchema.safeParse({ ...m, sound: older }).success).toBe(false);
  });
});
