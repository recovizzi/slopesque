// @vitest-environment happy-dom
// What keeps the panel alive when closed (openspec keep-panel-alive), as the player's sources say it: a source that
// plays and is heard (`playing`), only sources paused, ended or silent (`held`), none (`none`); told to the panel only
// when it changes; Slopesque's own mute changes nothing.
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { PanelMediaMessage } from '@slopesque/shared';
import { keepOf, reportToPanel } from './keep-alive';
import { LEAVE_MS, useSound, type SourceInit } from './store';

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

afterEach(() => {
  vi.useFakeTimers();
  for (const s of S().sources) S().unregister(s.id);
  vi.advanceTimersByTime(LEAVE_MS);
  vi.useRealTimers();
});

describe('what the player holds', () => {
  test('nothing: none', () => expect(keepOf([])).toBe('none'));

  test('a source heard: playing, whatever the others', () => {
    S().registerSource(source('a', { state: 'paused', audible: false }));
    S().registerSource(source('b'));
    expect(keepOf(S().sources)).toBe('playing');
  });

  test('paused, ended, or playing without a sound (muted by its site): held', () => {
    for (const more of [
      { state: 'paused', audible: false },
      { state: 'ended', audible: false },
      { state: 'playing', audible: false },
    ] as const) {
      S().registerSource(source('a', more));
      expect(keepOf(S().sources)).toBe('held');
      S().unregister('a');
    }
  });

  test('Slopesque muted: still playing (the page’s level)', () => {
    S().registerSource(source('a'));
    S().toggleMute();
    expect(keepOf(S().sources)).toBe('playing');
    S().toggleMute();
  });
});

describe('told to the panel', () => {
  test('each change, once', () => {
    const sent: PanelMediaMessage[] = [];
    const stop = reportToPanel(m => sent.push(m));
    expect(sent).toEqual([]); // nothing yet: the panel starts at « none »
    S().registerSource(source('a'));
    S().updateSource('a', { title: 'Autre titre' });
    S().updateSource('a', { state: 'paused', audible: false });
    S().registerSource(source('b', { state: 'paused', audible: false }));
    S().unregister('a');
    S().unregister('b');
    stop();
    S().registerSource(source('c'));
    expect(sent.map(m => m.media)).toEqual(['playing', 'held', 'none']);
    expect(sent[0]).toEqual({ type: 'slp-panel-media', media: 'playing' });
  });

  test('a source already there at the start: said at once', () => {
    S().registerSource(source('a', { state: 'paused', audible: false }));
    const sent: PanelMediaMessage[] = [];
    reportToPanel(m => sent.push(m))();
    expect(sent).toEqual([{ type: 'slp-panel-media', media: 'held' }]);
  });
});
