// The page turn's noise on the virtual clock (R4-08): the book's sound its author chose, decoded from the start, at
// its volume, at each turn; its first 3 s at most, cut by a 150 ms fade; 3 at once at most, a 4th fading the oldest
// out; the rustle when the chosen sound can't be read.
import { describe, expect, test } from 'vitest';
import { valueAt } from './automation.js';
import { cue, rig, soundOf } from './test-support.js';
import { RUSTLE, TURN_FADE_MS, TURN_MAX_MS } from './turn.js';

const book = (id: string) =>
  soundOf(
    [cue(1, { ambiance: 'forest' })],
    { forest: 60_000, door: 900, storm: 8000 },
    {
      pageTurnSound: true,
      pageTurnSoundId: id,
    },
  );
const turn = (r: Awaited<ReturnType<typeof rig>>, leaf: number) => r.host.emit({ type: 'turn', leaf, dir: 1 });

describe('the page turn’s sound', () => {
  test('the chosen sound, decoded from the start, at its volume, at each turn; the rustle not played', async () => {
    const sound = book('door');
    sound.sounds = sound.sounds.map(s => (s.id === 'door' ? { ...s, volume: 0.5 } : s));
    const r = await rig(sound, {}, h => (h.slots = [4, 5]));
    expect(r.loaded).toContain('door:900');
    r.audio.start();
    turn(r, 2);
    turn(r, 3);
    await r.wait();
    expect(r.voices('door').map(v => v.gain.value())).toEqual([0.5, 0.5]);
    expect(r.voices('turn')).toEqual([]);
    expect(r.audio.snapshot()).toMatchObject({ turns: 2, turnSound: 'door' });
    await r.wait(1000);
    expect(r.voices('door').every(v => v.stoppedAt !== null)).toBe(true);
  });

  test('a long sound: its first 3 s, faded out over 150 ms', async () => {
    const r = await rig(book('storm'), {}, h => (h.slots = [4, 5]));
    r.audio.start();
    const at = r.mixer.now();
    turn(r, 2);
    await r.wait(TURN_MAX_MS + 10);
    const [v] = r.voices('storm');
    expect(valueAt(v!.gain.course, at + TURN_MAX_MS - TURN_FADE_MS - 1)).toBe(1);
    expect(valueAt(v!.gain.course, at + TURN_MAX_MS)).toBe(0);
    expect(v!.stoppedAt).toBe(at + TURN_MAX_MS);
  });

  test('three at once at most: a fourth turn fades the oldest out', async () => {
    const r = await rig(book('storm'), {}, h => (h.slots = [4, 5]));
    r.audio.start();
    for (let i = 0; i < 4; i++) turn(r, 2 + i);
    await r.wait(TURN_FADE_MS);
    const [first, ...others] = r.voices('storm');
    expect(others).toHaveLength(3);
    expect(first!.stoppedAt).not.toBeNull();
    expect(others.every(v => v.stoppedAt === null)).toBe(true);
  });

  test('the rustle when the chosen sound can’t be read, or names none', async () => {
    const gone = await rig(book('door'), { load: () => Promise.reject(new Error('gone')) });
    gone.audio.start();
    turn(gone, 1);
    await gone.wait();
    expect(gone.voices('turn')).toHaveLength(1);
    expect(gone.audio.snapshot().turnSound).toBe(RUSTLE);
    const none = await rig(book('nothing'));
    none.audio.start();
    turn(none, 1);
    await none.wait();
    expect(none.audio.snapshot().turnSound).toBe(RUSTLE);
  });
});
