// @vitest-environment happy-dom
// The sound's rules (openspec add-sound-player, « Lecteur dans l'en-tête », « La pastille du lecteur », « Volume
// général »), in simulated time: the player after more than 3 s of continuous sound (never for a short one), kept while
// a source plays (muted too), gone 20 s after none plays — a closed source too —, back to waiting when one plays again;
// Play resumes the source started last; the volume and the muting kept and applied.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SOUND, SOUND_KEY } from '@slopesque/shared';
import { outputGain } from '../../lib/sound-output';
import { APPEAR_MS, LEAVE_MS, useSound, type SourceInit } from './store';

const source = (id: string, more: Partial<SourceInit> = {}): SourceInit => ({
  id,
  owner: { kind: 'app', id: 'web' },
  title: `Vidéo ${id}`,
  detail: 'Navigateur · site.test',
  state: 'playing',
  audible: true,
  play: vi.fn(),
  pause: vi.fn(),
  ...more,
});
const S = () => useSound.getState();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  localStorage.clear();
});
afterEach(() => {
  for (const s of S().sources) S().unregister(s.id);
  vi.advanceTimersByTime(LEAVE_MS + APPEAR_MS);
  useSound.setState({ settings: DEFAULT_SOUND, loaded: false });
  vi.useRealTimers();
});

describe('the header’s player', () => {
  test('appears after more than 3 s of continuous sound, not before', () => {
    S().registerSource(source('a'));
    vi.advanceTimersByTime(APPEAR_MS - 1);
    expect(S().shown).toBe(false);
    vi.advanceTimersByTime(1);
    expect(S().shown).toBe(true);
    expect(S().leavingAt).toBeNull();
  });

  test('a short sound never shows it; a break starts the count again', () => {
    S().registerSource(source('a'));
    vi.advanceTimersByTime(1000);
    S().updateSource('a', { state: 'ended', audible: false });
    vi.advanceTimersByTime(APPEAR_MS);
    expect(S().shown).toBe(false);
    S().updateSource('a', { state: 'playing', audible: true });
    vi.advanceTimersByTime(2000);
    S().updateSource('a', { audible: false }); // silent a moment (its page muted it)
    S().updateSource('a', { audible: true });
    vi.advanceTimersByTime(2000);
    expect(S().shown).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(S().shown).toBe(true);
  });

  test('stays while a source plays, muted too; leaves 20 s after the pause', () => {
    S().registerSource(source('a'));
    vi.advanceTimersByTime(APPEAR_MS);
    S().toggleMute();
    S().updateSource('a', { audible: true });
    vi.advanceTimersByTime(LEAVE_MS * 2);
    expect(S().shown).toBe(true);
    S().updateSource('a', { state: 'paused', audible: false });
    expect(S().leavingAt).toBe(Date.now() + LEAVE_MS);
    vi.advanceTimersByTime(LEAVE_MS - 1);
    expect(S().shown).toBe(true);
    vi.advanceTimersByTime(1);
    expect(S().shown).toBe(false);
    expect(S().leavingAt).toBeNull();
  });

  test('a source playing again within the 20 s keeps it', () => {
    S().registerSource(source('a'));
    vi.advanceTimersByTime(APPEAR_MS);
    S().updateSource('a', { state: 'paused', audible: false });
    vi.advanceTimersByTime(LEAVE_MS - 1000);
    S().updateSource('a', { state: 'playing', audible: true });
    expect(S().leavingAt).toBeNull();
    vi.advanceTimersByTime(LEAVE_MS * 2);
    expect(S().shown).toBe(true);
  });

  test('its only source closed: it still waits the 20 s', () => {
    const off = S().registerSource(source('a'));
    vi.advanceTimersByTime(APPEAR_MS);
    off();
    expect(S().sources).toEqual([]);
    expect(S().shown).toBe(true);
    vi.advanceTimersByTime(LEAVE_MS - 1);
    expect(S().shown).toBe(true);
    vi.advanceTimersByTime(1);
    expect(S().shown).toBe(false);
  });
});

describe('play and pause', () => {
  test('pause stops every source that plays; play resumes only the one started last', () => {
    const a = source('a'),
      b = source('b', { state: 'paused', audible: false }),
      c = source('c');
    S().registerSource(a);
    vi.advanceTimersByTime(10);
    S().registerSource(b);
    vi.advanceTimersByTime(10);
    S().registerSource(c);
    S().pauseAll();
    expect(a.pause).toHaveBeenCalledOnce();
    expect(b.pause).not.toHaveBeenCalled();
    expect(c.pause).toHaveBeenCalledOnce();
    S().updateSource('a', { state: 'paused', audible: false });
    S().updateSource('c', { state: 'paused', audible: false });
    S().resume();
    expect(c.play).toHaveBeenCalledOnce();
    expect(a.play).not.toHaveBeenCalled();
    expect(b.play).not.toHaveBeenCalled();
  });

  test('started last: a source that starts again moves ahead', () => {
    const a = source('a'),
      c = source('c');
    S().registerSource(a);
    vi.advanceTimersByTime(10);
    S().registerSource(c);
    vi.advanceTimersByTime(10);
    S().updateSource('a', { state: 'paused' });
    S().updateSource('a', { state: 'playing' });
    S().updateSource('a', { state: 'paused' });
    S().updateSource('c', { state: 'paused' });
    S().resume();
    expect(a.play).toHaveBeenCalledOnce();
    expect(c.play).not.toHaveBeenCalled();
  });
});

describe('the master volume', () => {
  test('mute keeps the volume, a new volume unmutes; kept on the device and applied to the output', () => {
    S().setVolume(70);
    expect(outputGain()).toBeCloseTo(0.49);
    S().toggleMute();
    expect(S().settings).toEqual({ ...DEFAULT_SOUND, volume: 70, muted: true });
    expect(outputGain()).toBe(0);
    expect(JSON.parse(localStorage.getItem(SOUND_KEY) ?? 'null')).toEqual(S().settings);
    S().setVolume(40);
    expect(S().settings).toEqual({ ...DEFAULT_SOUND, volume: 40, muted: false });
    expect(outputGain()).toBeCloseTo(0.16);
    S().toggleMute();
    S().toggleMute();
    expect(S().settings.volume).toBe(40);
  });

  test('settings changed elsewhere: taken, not saved again', () => {
    S().loadSettings({ volume: 30, muted: true, player: false });
    expect(S().loaded).toBe(true);
    expect(S().settings.player).toBe(false);
    expect(localStorage.getItem(SOUND_KEY)).toBeNull();
    expect(outputGain()).toBe(0);
  });
});
