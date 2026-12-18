// The book's audio on the virtual clock (spec T-275): what plays, when, at which gain — the first gesture, the
// timeline's fades, the ducking, the queue, the page-turn noise, the closed book, the pause and the return.
import { describe, expect, test } from 'vitest';
import { valueAt } from './automation.js';
import { cue, rig, soundOf } from './test-support.js';
import type { VirtualVoice } from './virtual-mixer.js';

const gainAt = (v: VirtualVoice | undefined, t: number) => (v ? valueAt(v.gain.course, t) : 0);
const AMB = { forest: 60_000, waves: 50_000, rain: 40_000 };

describe('the first gesture', () => {
  test('nothing before it; after it, the ambience of the place fades in, looping', async () => {
    const r = await rig(soundOf([cue(1, { ambiance: 'forest' })], AMB));
    expect(r.mixer.voices).toEqual([]);
    expect(r.audio.snapshot()).toMatchObject({ started: false, audible: false });
    r.audio.start();
    await r.wait();
    const [v] = r.voices('forest');
    expect(v?.loop).toBe(true);
    expect(r.mixer.woken).toBe(true);
    expect(gainAt(v, r.mixer.now())).toBe(0);
    await r.wait(1000);
    expect(r.audio.snapshot().gains.ambiance).toBeCloseTo(0.5);
    await r.wait(1000);
    expect(r.audio.snapshot()).toMatchObject({ ambiance: 'forest', audible: true, gains: { ambiance: 1 } });
  });

  test('silent during the arrival: the cover’s sounds start once it is over', async () => {
    const sound = soundOf([cue(0, { ambiance: 'forest', effect: 'hello' })], { ...AMB, hello: 2000 });
    const r = await rig(sound, {}, h => {
      h.arrived = false;
      h.slots = [0];
    });
    r.audio.start();
    await r.wait(500);
    expect(r.mixer.voices).toEqual([]);
    r.host.arrived = true;
    r.host.emit({ type: 'arrived' });
    await r.wait();
    expect(r.audio.snapshot()).toMatchObject({ ambiance: 'forest', effect: 'hello' });
  });
});

describe('the timeline', () => {
  const sound = soundOf(
    [cue(2, { ambiance: 'forest' }), cue(8, { ambiance: 'waves' }), cue(10, { silence: true })],
    AMB,
  );
  test('the same ambience over two spreads goes on without starting again', async () => {
    const r = await rig(sound, {}, h => (h.slots = [2, 3]));
    r.audio.start();
    await r.wait(2000);
    r.host.go(4, 5);
    r.host.go(6, 7);
    await r.wait(100);
    expect(r.voices('forest')).toHaveLength(1);
    expect(r.voices('forest')[0]?.stoppedAt).toBeNull();
  });
  test('another ambience: a crossfade of the book’s length (2 s)', async () => {
    const r = await rig(sound, {}, h => (h.slots = [6, 7]));
    r.audio.start();
    await r.wait(3000);
    const t0 = r.mixer.now();
    r.host.go(8, 9);
    await r.wait();
    const [forest] = r.voices('forest');
    const [waves] = r.voices('waves');
    expect(gainAt(forest, t0 + 1000)).toBeCloseTo(0.5);
    expect(gainAt(waves, t0 + 1000)).toBeCloseTo(0.5);
    expect(gainAt(forest, t0 + 2000)).toBe(0);
    await r.wait(2000);
    expect(forest?.stoppedAt).toBe(t0 + 2000);
    expect(r.audio.snapshot().ambiance).toBe('waves');
  });
  test('« Silence »: the ambience fades out, nothing plays', async () => {
    const r = await rig(sound, {}, h => (h.slots = [8, 9]));
    r.audio.start();
    await r.wait(2000);
    r.host.go(10, 11);
    await r.wait(2000);
    expect(r.voices('waves')[0]?.stoppedAt).not.toBeNull();
    expect(r.audio.snapshot()).toMatchObject({ ambiance: null, audible: false });
  });
  test('before the first ambience, silence', async () => {
    const r = await rig(sound, {}, h => (h.slots = [0]));
    r.audio.start();
    await r.wait(100);
    expect(r.mixer.voices).toEqual([]);
  });
  test('the crossfade’s length is the book’s', async () => {
    const r = await rig({ ...sound, crossfadeMs: 500 }, {}, h => (h.slots = [2, 3]));
    r.audio.start();
    await r.wait(500);
    expect(r.audio.snapshot().gains.ambiance).toBe(1);
  });
});

describe('the effects', () => {
  const fx = { ...AMB, a: 1000, b: 1000, c: 1000, d: 1000, e: 1000, gull: 3000 };
  const sound = soundOf(
    [
      cue(1, { ambiance: 'waves' }),
      cue(2, { effect: 'a' }),
      cue(4, { effect: 'b' }),
      cue(6, { effect: 'c' }),
      cue(8, { effect: 'd' }),
      cue(10, { effect: 'e' }),
      cue(12, { effect: 'gull' }),
    ],
    fx,
  );
  test('one plays over the ambience, ducked to 60 % in 150 ms, back after', async () => {
    const r = await rig(sound, {}, h => (h.slots = [10, 11]));
    r.audio.start();
    await r.wait(2000);
    const t0 = r.mixer.now();
    r.host.go(12, 13);
    await r.wait();
    expect(r.audio.snapshot().effect).toBe('gull');
    await r.wait(150);
    expect(r.audio.snapshot().gains.duck).toBeCloseTo(0.6);
    await r.wait(3000 - 150);
    expect(r.voices('gull')[0]?.stoppedAt).toBe(t0 + 3000);
    await r.wait(150);
    expect(r.audio.snapshot().gains.duck).toBe(1);
  });
  test('turning fast: after A, C, D and E; B is dropped', async () => {
    const r = await rig(sound, {}, h => (h.slots = [1]));
    r.audio.start();
    await r.wait();
    for (const s of [2, 4, 6, 8, 10]) r.host.go(s, s + 1);
    await r.wait();
    expect(r.audio.snapshot()).toMatchObject({ effect: 'a', waiting: ['c', 'd', 'e'] });
    const heard: string[] = [];
    for (let i = 0; i < 5; i++) {
      const e = r.audio.snapshot().effect;
      if (e) heard.push(e);
      await r.wait(1000);
    }
    expect(heard).toEqual(['a', 'c', 'd', 'e']);
    expect(r.audio.snapshot().gains.duck).toBe(1);
  });
  test('a back-and-forth: the effect playing is not queued again', async () => {
    const r = await rig(sound, {}, h => (h.slots = [12, 13]));
    r.audio.start();
    await r.wait(500);
    r.host.go(10, 11);
    r.host.go(12, 13);
    await r.wait();
    expect(r.audio.snapshot()).toMatchObject({ effect: 'gull', waiting: ['e'] });
  });
  test('the page-turn noise: off by default; on, at each turn, out of the queue, not ducking', async () => {
    const off = await rig(sound);
    off.audio.start();
    off.host.emit({ type: 'turn', leaf: 1, dir: 1 });
    await off.wait();
    expect(off.voices('turn')).toEqual([]);
    const r = await rig({ ...sound, pageTurnSound: true }, {}, h => (h.slots = [12, 13]));
    r.audio.start();
    await r.wait(200);
    for (let i = 0; i < 3; i++) r.host.emit({ type: 'turn', leaf: 6 + i, dir: 1 });
    await r.wait();
    expect(r.voices('turn')).toHaveLength(3);
    expect(r.audio.snapshot()).toMatchObject({ effect: 'gull', turns: 3 });
    expect(r.voices('gull')[0]?.stoppedAt).toBeNull();
  });
  test('the effects of the pages near are decoded ahead, not the far ones', async () => {
    const r = await rig(sound, {}, h => (h.slots = [2, 3]));
    expect(r.loaded.map(s => s.split(':')[0]).sort()).toEqual(['a', 'b', 'c', 'waves']);
  });
});

describe('pause and return', () => {
  const sound = soundOf([cue(1, { ambiance: 'forest', effect: 'a' }), cue(2, { effect: 'b' })], {
    ...AMB,
    a: 5000,
    b: 1000,
  });
  test('away: a 300 ms fade, the queue emptied; back in a published book, the ambience again, no effect', async () => {
    const r = await rig(sound, {}, h => (h.slots = [1]));
    r.audio.start();
    r.host.go(2, 3);
    await r.wait(2500);
    expect(r.audio.snapshot()).toMatchObject({ effect: 'a', waiting: ['b'] });
    r.host.emit({ type: 'pause', fadeMs: 300 });
    await r.wait(300);
    expect(r.audio.snapshot()).toMatchObject({ paused: true, ambiance: null, effect: null, waiting: [] });
    expect(r.mixer.voices.every(v => v.stoppedAt !== null)).toBe(true);
    r.host.emit({ type: 'resume', fadeMs: 300 });
    await r.wait(300);
    expect(r.audio.snapshot()).toMatchObject({ paused: false, ambiance: 'forest', effect: null, waiting: [] });
    const [first, again] = r.voices('forest');
    expect(again?.offsetMs).toBe((first?.stoppedAt ?? 0) - 300 - (first?.startedAt ?? 0));
  });
  test('in the studio: back, it waits for play()', async () => {
    const r = await rig(sound, { resumeOnReturn: false });
    r.audio.start();
    await r.wait(500);
    r.host.emit({ type: 'pause', fadeMs: 300 });
    r.host.emit({ type: 'resume', fadeMs: 300 });
    await r.wait(500);
    expect(r.audio.snapshot()).toMatchObject({ paused: true, audible: false });
    r.audio.play();
    await r.wait(300);
    expect(r.audio.snapshot()).toMatchObject({ paused: false, ambiance: 'forest', audible: true });
  });
  test('the header’s pause is not undone by the tab coming back', async () => {
    const r = await rig(sound);
    r.audio.start();
    r.audio.pause();
    r.host.emit({ type: 'resume', fadeMs: 300 });
    await r.wait(500);
    expect(r.audio.snapshot().paused).toBe(true);
  });
  test('play() before any gesture is the first gesture', async () => {
    const r = await rig(sound);
    r.audio.play();
    await r.wait();
    expect(r.audio.snapshot()).toMatchObject({ started: true, ambiance: 'forest' });
  });
});

describe('the volume', () => {
  test('the book’s gain is its volume squared (as Slopesque’s), 0 when muted; the change notified', async () => {
    const r = await rig(soundOf([cue(1, { ambiance: 'forest' })], AMB, { defaultVolume: 0.8 }));
    let changes = 0;
    r.audio.onChange(() => changes++);
    expect(r.audio.snapshot().gains.master).toBeCloseTo(0.64);
    r.audio.start();
    r.audio.setVolume(0.3);
    await r.wait(50);
    expect(r.audio.snapshot().gains.master).toBeCloseTo(0.09);
    r.audio.setMuted(true);
    await r.wait(2000);
    expect(r.audio.snapshot()).toMatchObject({ muted: true, audible: false, gains: { master: 0 } });
    r.audio.setVolume(7);
    expect(r.audio.volume).toBe(1);
    expect(changes).toBeGreaterThanOrEqual(4);
  });
  test('the reader’s own volume wins over the author’s', async () => {
    const r = await rig(soundOf([], AMB, { defaultVolume: 0.8 }), { volume: 0.3, muted: true });
    expect(r.audio.snapshot()).toMatchObject({ volume: 0.3, muted: true });
  });
});

describe('disposed of', () => {
  test('a sound still decoding when the audio is disposed of never plays (ambience, effect, page turn)', async () => {
    let decoded = () => {};
    const gate = new Promise<void>(r => (decoded = r));
    const sound = soundOf(
      [cue(1, { ambiance: 'forest', effect: 'hello' })],
      { ...AMB, hello: 2000, page: 300 },
      {
        pageTurnSound: true,
        pageTurnSoundId: 'page',
      },
    );
    const r = await rig(sound, { load: src => gate.then(() => new TextEncoder().encode(src).buffer) });
    r.audio.start();
    r.host.emit({ type: 'turn', leaf: 1, dir: 1 });
    await r.wait();
    r.audio.dispose();
    decoded();
    await r.wait(100);
    expect(r.mixer.voices).toEqual([]);
  });
});
