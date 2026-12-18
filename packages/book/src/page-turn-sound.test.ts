import { describe, expect, it } from 'vitest';
import { epubModel } from './epub/model.js';
import { loadBook } from './load.js';
import { squareBook } from './fixtures.js';
import { MPH_VERSION, readMph, type MphFiles } from './mph.js';
import { BookManifestSchema } from './schema/manifest.js';
import { EMPTY_SOUND_PLAN, type SoundPlan } from './schema/sound.js';
import { changeSound, choosePageTurn, PAGE_TURN_NONE, PAGE_TURN_RUSTLE, pageTurnOf } from './sound/edit.js';
import { dropSound, repairSound, soundIssues } from './sound/rules.js';
import { manifestSound } from './sound/manifest.js';
import { book, json, manifest, sound, ulid } from './test-support.js';

const door = { ...sound('effect', ulid(1)), name: 'Porte', durationS: 1.2 };
const forest = sound('ambiance', ulid(3));
const plan: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [door, forest] };
const none = new Set<string>();

describe('the page turn’s sound of a book', () => {
  it('none by default; the reader’s own rustle in a book kept before the choice', () => {
    expect(pageTurnOf(EMPTY_SOUND_PLAN)).toBe(PAGE_TURN_NONE);
    const b = book();
    const { pageTurnSoundId: _, ...older } = { ...b.sound, pageTurnSound: true };
    const r = loadBook({ ...json(b), sound: older });
    expect(r).toEqual({ ok: true, value: { ...b, sound: { ...older, pageTurnSoundId: null } }, repaired: false });
    expect(r.ok && pageTurnOf(r.value.sound)).toBe(PAGE_TURN_RUSTLE);
  });

  it('chosen among none, the rustle and the book’s sounds (any kind); an unknown sound refused', () => {
    const rustle = choosePageTurn(plan, PAGE_TURN_RUSTLE);
    expect(rustle).toMatchObject({ pageTurnSound: true, pageTurnSoundId: null });
    const own = choosePageTurn(rustle, door.id);
    expect(own).toMatchObject({ pageTurnSound: true, pageTurnSoundId: door.id });
    expect(pageTurnOf(own)).toBe(door.id);
    expect(pageTurnOf(choosePageTurn(own, forest.id))).toBe(forest.id);
    expect(choosePageTurn(own, PAGE_TURN_NONE)).toMatchObject({ pageTurnSound: false, pageTurnSoundId: null });
    expect(choosePageTurn(own, ulid(9))).toBe(own);
    expect(choosePageTurn(own, door.id)).toBe(own);
  });

  it('an id naming no sound breaks the invariant, never repaired: the book is refused', () => {
    expect(soundIssues({ ...plan, pageTurnSoundId: door.id }, none)).toEqual([]);
    const wrong = { ...plan, pageTurnSoundId: ulid(9) };
    expect(soundIssues(wrong, none)).toEqual([`sound.pageTurnSoundId: no sound ${ulid(9)}`]);
    expect(repairSound(wrong, none).pageTurnSoundId).toBe(ulid(9));
    expect(loadBook({ ...json(book()), sound: wrong })).toMatchObject({ ok: false });
  });

  it('kept when its sound is replaced or compressed again; back to the rustle when it is deleted', () => {
    const chosen = choosePageTurn(plan, door.id);
    expect(changeSound(chosen, door.id, { durationS: 30, quality: 'light' }).pageTurnSoundId).toBe(door.id);
    expect(dropSound(chosen, forest.id).pageTurnSoundId).toBe(door.id);
    expect(dropSound(chosen, door.id)).toMatchObject({ pageTurnSound: true, pageTurnSoundId: null });
  });

  it('goes through a .mph; one naming no sound of the book refused', () => {
    const { book: b, pages } = squareBook();
    const files = (p: SoundPlan): MphFiles => ({
      info: { mphVersion: MPH_VERSION, extensionVersion: '0.3.0' },
      book: json({ ...b, sound: p }),
      page: id => json(pages.find(x => x.id === id)),
      assets: new Set([door.assetId]),
    });
    const read = readMph(files(choosePageTurn(plan, door.id)), { id: ulid(9), now: new Date(0) });
    expect(read.ok && read.book.sound.pageTurnSoundId).toBe(door.id);
    const wrong = readMph(files({ ...plan, pageTurnSoundId: ulid(8) }), { id: ulid(9), now: new Date(0) });
    expect(wrong).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('is in the manifest; its schema refuses an id naming none of its sounds; an older one without it is refused', () => {
    const sound = manifestSound(choosePageTurn(plan, door.id), [], s => `f/${s.id}.mp3`);
    expect(sound?.pageTurnSoundId).toBe(door.id);
    const m = { ...manifest(), sound };
    expect(BookManifestSchema.safeParse(m).success).toBe(true);
    const unknown = BookManifestSchema.safeParse({ ...m, sound: sound && { ...sound, pageTurnSoundId: 'x' } });
    expect(unknown.success || unknown.error.issues[0]).toMatchObject({
      path: ['sound', 'pageTurnSoundId'],
      message: 'aucun son de sound.sounds',
    });
    const { pageTurnSoundId: _, ...older } = sound!;
    expect(BookManifestSchema.safeParse({ ...m, sound: older }).success).toBe(false);
  });

  it('leaves the EPUB as it is: a sound only the page turn plays is not in it', () => {
    const b = book();
    const epub = (p: SoundPlan) =>
      epubModel({ book: { ...b, sound: p }, texts: b.pages.map(() => ''), side: 1600, now: new Date(0) });
    expect(epub(choosePageTurn(plan, door.id))).toEqual(epub(plan));
    expect(epub(choosePageTurn(plan, door.id)).sounds).toEqual([]);
  });
});
