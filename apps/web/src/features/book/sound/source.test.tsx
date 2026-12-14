// @vitest-environment happy-dom
// A book's sound in the header's player (TS-SON-19, TS-SON-20, TS-SON-22): one source while it plays, its title and
// what plays, play and pause through the book's audio; the player shown after 3 s of sound (an effect alone not);
// one book sound at a time; the panel away, or another app on the stage: paused, back only by the play button; the
// preview closed: the source gone.
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULT_SOUND } from '@slopesque/shared';
import { useApps } from '../../apps/testing';
import { APPEAR_MS, LEAVE_MS, useSound } from '../../sound/store';
import { bookSource, type BookSoundPlayer } from './source';
import { listenDetail, previewDetail, useBookSound } from './use-book-sound';

class FakePlayer implements BookSoundPlayer {
  s = { started: false, paused: false, audible: false };
  ambiance: string | null = null;
  calls: string[] = [];
  private listeners = new Set<() => void>();
  snapshot = () => ({ ...this.s });
  set(patch: Partial<FakePlayer['s']>, ambiance = this.ambiance) {
    Object.assign(this.s, patch);
    this.ambiance = ambiance;
    this.listeners.forEach(f => f());
  }
  play = () => {
    this.calls.push('play');
    this.set({ started: true, paused: false, audible: true });
  };
  pause = (by: 'host' | 'away' = 'host') => {
    this.calls.push(`pause:${by}`);
    if (!this.s.paused) this.set({ paused: true, audible: false });
  };
  onChange = (f: () => void) => {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  };
}

const S = () => useSound.getState();

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const s of S().sources) S().unregister(s.id);
  vi.advanceTimersByTime(LEAVE_MS + APPEAR_MS);
  useSound.setState({ settings: DEFAULT_SOUND, loaded: false });
  vi.useRealTimers();
});

describe('the source of a book’s sound', () => {
  test('registered once it plays: its owner, title, what plays; shown after 3 s of sound', () => {
    const p = new FakePlayer();
    const src = bookSource(p, { title: 'Pipo le petit nuage', detail: () => previewDetail(p.ambiance && 'Forêt') });
    expect(S().sources).toEqual([]);
    p.set({ started: true, audible: true }, 'forest');
    expect(S().sources).toMatchObject([
      {
        owner: { kind: 'app', id: 'book' },
        title: 'Ma Petite Histoire · Pipo le petit nuage',
        detail: 'Aperçu · ambiance Forêt',
        state: 'playing',
        audible: true,
      },
    ]);
    vi.advanceTimersByTime(APPEAR_MS);
    expect(S().shown).toBe(true);
    src.dispose();
  });

  test('an effect alone (a short sound) does not bring the player', () => {
    const p = new FakePlayer();
    const src = bookSource(p, { title: 'Pipo', detail: () => 'Aperçu' });
    p.set({ started: true, audible: true });
    vi.advanceTimersByTime(1000);
    p.set({ audible: false });
    vi.advanceTimersByTime(APPEAR_MS);
    expect(S().shown).toBe(false);
    src.dispose();
  });

  test('the header’s pause and play go through the book’s audio', () => {
    const p = new FakePlayer();
    const src = bookSource(p, { title: 'Pipo', detail: () => 'Aperçu' });
    p.set({ started: true, audible: true });
    S().pauseAll();
    expect(p.calls).toEqual(['pause:host']);
    expect(S().sources[0]?.state).toBe('paused');
    S().resume();
    expect(p.calls).toEqual(['pause:host', 'play']);
    expect(S().sources[0]?.state).toBe('playing');
    src.dispose();
  });

  test('one book sound at a time: listening pauses the preview, the preview pauses the listening', () => {
    const preview = new FakePlayer();
    const a = bookSource(preview, { title: 'Pipo', detail: () => previewDetail('Forêt') });
    preview.set({ started: true, audible: true });
    const gull = new FakePlayer();
    const b = bookSource(gull, { title: 'Pipo', detail: () => listenDetail('Mouette') });
    gull.set({ started: true, audible: true });
    expect(preview.calls).toEqual(['pause:host']);
    expect(
      S()
        .sources.filter(s => s.state === 'playing')
        .map(s => s.detail),
    ).toEqual(['Écoute · Mouette']);
    S()
      .sources.find(s => s.detail.startsWith('Aperçu'))
      ?.play();
    expect(gull.calls).toEqual(['pause:host']);
    a.dispose();
    b.dispose();
  });

  test('closed: a fade and a pause, the source gone; away: paused, nothing on return', () => {
    const p = new FakePlayer();
    const src = bookSource(p, { title: 'Pipo', detail: () => 'Aperçu' });
    p.set({ started: true, audible: true });
    src.away(true);
    src.away(false);
    expect(p.calls).toEqual(['pause:away']);
    src.dispose();
    expect(S().sources).toEqual([]);
    p.set({ paused: false, audible: true });
    expect(S().sources).toEqual([]);
  });
});

function Host({ player }: { player: BookSoundPlayer | null }) {
  useBookSound(player, 'Pipo', () => 'Aperçu');
  return null;
}

describe('useBookSound', () => {
  test('lives with its host; paused when the panel is hidden or another app is shown', () => {
    const p = new FakePlayer();
    useApps.setState({ active: 'book' });
    const view = render(<Host player={p} />);
    act(() => p.set({ started: true, audible: true }));
    expect(S().sources).toHaveLength(1);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(p.calls).toEqual(['pause:away']);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    act(() => p.set({ paused: false, audible: true }));
    act(() => useApps.setState({ active: 'web' }));
    expect(p.calls).toEqual(['pause:away', 'pause:away']);
    view.unmount();
    expect(S().sources).toEqual([]);
  });
});
