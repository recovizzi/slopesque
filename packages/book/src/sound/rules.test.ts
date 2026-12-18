import { describe, expect, it } from 'vitest';
import { cueOf, cuesUsing, dropPageCue, dropSound, repairSound, soundIssues } from './rules.js';
import { EMPTY_SOUND_PLAN, type PageSoundCue, type SoundPlan } from '../schema/sound.js';
import { loadBook } from '../load.js';
import { book, json, sound, ulid } from '../test-support.js';

const [p1, p2, p3] = [ulid(1), ulid(2), ulid(3)];
const pageIds = new Set([p1, p2, p3]);
const amb = sound('ambiance', ulid(10));
const amb2 = sound('ambiance', ulid(11));
const fx = sound('effect', ulid(12));
const cue = (pageId: string, o: Partial<PageSoundCue> = {}): PageSoundCue => ({
  pageId,
  ambianceSoundId: null,
  silence: false,
  effectSoundId: null,
  ...o,
});
const plan = (cues: PageSoundCue[], sounds = [amb, amb2, fx]): SoundPlan => ({ ...EMPTY_SOUND_PLAN, sounds, cues });

describe('sound plan invariants', () => {
  it('accepts a plan that is right', () => {
    const p = plan([
      cue(p1, { ambianceSoundId: amb.id }),
      cue(p2, { silence: true, effectSoundId: fx.id }),
      cue(p3, { effectSoundId: fx.id }),
    ]);
    expect(soundIssues(p, pageIds)).toEqual([]);
    expect(soundIssues(EMPTY_SOUND_PLAN, pageIds)).toEqual([]);
  });
  it('refuses a second cue on a page', () => {
    expect(soundIssues(plan([cue(p1, { silence: true }), cue(p1, { effectSoundId: fx.id })]), pageIds)).toHaveLength(1);
  });
  it('refuses a cue of no page', () => {
    expect(soundIssues(plan([cue(ulid(9), { silence: true })]), pageIds)).toEqual([
      `sound.cues[${ulid(9)}]: no such page`,
    ]);
  });
  it('refuses silence with an ambience', () => {
    expect(soundIssues(plan([cue(p1, { silence: true, ambianceSoundId: amb.id })]), pageIds)).toHaveLength(1);
  });
  it('refuses a missing sound and a sound of the wrong kind', () => {
    expect(soundIssues(plan([cue(p1, { ambianceSoundId: ulid(20) })]), pageIds)).toHaveLength(1);
    expect(soundIssues(plan([cue(p1, { ambianceSoundId: fx.id })]), pageIds)).toHaveLength(1);
    expect(soundIssues(plan([cue(p1, { effectSoundId: amb.id })]), pageIds)).toHaveLength(1);
    expect(soundIssues(plan([cue(p1, { effectSoundId: ulid(21) })]), pageIds)).toHaveLength(1);
  });
  it('refuses two sounds with one id', () => {
    expect(soundIssues(plan([], [amb, amb]), pageIds)).toHaveLength(1);
  });
});

describe('sound plan repair', () => {
  it('leaves a good plan as it is', () => {
    const p = plan([cue(p1, { ambianceSoundId: amb.id, effectSoundId: fx.id })]);
    expect(repairSound(p, pageIds)).toEqual(p);
  });
  it('drops the cues of missing pages and second cues', () => {
    const p = plan([cue(p1, { silence: true }), cue(p1, { effectSoundId: fx.id }), cue(ulid(9), { silence: true })]);
    expect(repairSound(p, pageIds).cues).toEqual([cue(p1, { silence: true })]);
  });
  it('keeps the ambience when silence comes with it', () => {
    expect(repairSound(plan([cue(p1, { silence: true, ambianceSoundId: amb.id })]), pageIds).cues).toEqual([
      cue(p1, { ambianceSoundId: amb.id }),
    ]);
  });
  it('takes out a sound that is missing or wrong, and the cue left empty', () => {
    const p = plan([cue(p1, { ambianceSoundId: fx.id, effectSoundId: fx.id }), cue(p2, { effectSoundId: ulid(30) })]);
    expect(repairSound(p, pageIds).cues).toEqual([cue(p1, { effectSoundId: fx.id })]);
  });
  it('gives a plan with no issue', () => {
    const bad = plan([
      cue(p1, { silence: true, ambianceSoundId: amb.id }),
      cue(p1),
      cue(ulid(9), { silence: true }),
      cue(p2, { effectSoundId: amb.id }),
    ]);
    expect(soundIssues(repairSound(bad, pageIds), pageIds)).toEqual([]);
  });
});

describe('sound plan edits', () => {
  const p = plan([
    cue(p1, { ambianceSoundId: amb.id, effectSoundId: fx.id }),
    cue(p2, { ambianceSoundId: amb.id }),
    cue(p3, { silence: true }),
  ]);
  it('finds the cue of a page', () => {
    expect(cueOf(p, p3)).toEqual(cue(p3, { silence: true }));
    expect(cueOf(p, ulid(9))).toBeNull();
  });
  it('lists the cues that use a sound', () => {
    expect(cuesUsing(p, amb.id).map(c => c.pageId)).toEqual([p1, p2]);
    expect(cuesUsing(p, amb2.id)).toEqual([]);
  });
  it('deletes the cue of a deleted page', () => {
    expect(dropPageCue(p, p1).cues.map(c => c.pageId)).toEqual([p2, p3]);
  });
  it('takes a deleted sound off its cues, and drops the cues left empty', () => {
    const next = dropSound(p, amb.id);
    expect(next.sounds.map(s => s.id)).toEqual([amb2.id, fx.id]);
    expect(next.cues).toEqual([cue(p1, { effectSoundId: fx.id }), cue(p3, { silence: true })]);
    expect(soundIssues(next, pageIds)).toEqual([]);
  });
});

describe('the page turn’s sound in the plan', () => {
  const door = { ...sound('effect', ulid(1)), name: 'Porte', durationS: 1.2 };
  const forest = sound('ambiance', ulid(3));
  const own: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [door, forest] };
  const none = new Set<string>();

  it('an id naming no sound breaks the invariant, never repaired: the book is refused', () => {
    expect(soundIssues({ ...own, pageTurnSoundId: door.id }, none)).toEqual([]);
    const wrong = { ...own, pageTurnSoundId: ulid(9) };
    expect(soundIssues(wrong, none)).toEqual([`sound.pageTurnSoundId: no sound ${ulid(9)}`]);
    expect(repairSound(wrong, none).pageTurnSoundId).toBe(ulid(9));
    expect(loadBook({ ...json(book()), sound: wrong })).toMatchObject({ ok: false });
  });
});
