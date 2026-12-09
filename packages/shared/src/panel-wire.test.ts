import { describe, expect, it } from 'vitest';
import {
  ALL_SITES,
  isPanelClose,
  isPanelMedia,
  isPanelMediaMessage,
  isPanelState,
  KEEP_ALIVE_MS,
  PANEL_CLOSE,
  panelLife,
  STORAGE_KEYS,
  TOGGLE_COMMAND,
  type PanelLife,
  type PanelMessage,
  type Timers,
} from './panel-wire.js';

/** Timers driven by hand: `advance(ms)` runs what is due. */
function clock() {
  let now = 0,
    n = 0;
  const due = new Map<number, { at: number; f: () => void }>();
  const timers: Timers = {
    set: (f, ms) => {
      due.set(++n, { at: now + ms, f });
      return n;
    },
    clear: t => void due.delete(t as number),
  };
  const advance = (ms: number) => {
    now += ms;
    for (const [id, t] of [...due].sort((a, b) => a[1].at - b[1].at))
      if (t.at <= now) {
        due.delete(id);
        t.f();
      }
  };
  return { timers, advance, pending: () => due.size };
}

function panel(delay = KEEP_ALIVE_MS) {
  const c = clock(),
    seen: PanelLife[] = [];
  const life = panelLife({ onChange: l => seen.push(l), timers: c.timers, delay: () => delay });
  return { life, seen, ...c };
}

describe('closing the panel', () => {
  it('nothing in the player: unloaded at once, as before', () => {
    const p = panel();
    p.life.close();
    expect(p.life.life).toBe('closed');
    expect(p.seen).toEqual(['closed']);
  });

  it('a source playing: hidden, with no limit', () => {
    const p = panel();
    p.life.setMedia('playing');
    p.life.close();
    expect(p.life.life).toBe('kept');
    p.advance(24 * 60 * 60_000);
    expect(p.life.life).toBe('kept');
    expect(p.pending()).toBe(0);
  });

  it('everything paused: hidden 10 minutes, then unloaded', () => {
    const p = panel();
    p.life.setMedia('held');
    expect(p.pending()).toBe(0); // shown: no countdown
    p.life.close();
    expect(p.life.life).toBe('kept');
    p.advance(KEEP_ALIVE_MS - 1);
    expect(p.life.life).toBe('kept');
    p.advance(1);
    expect(p.seen).toEqual(['kept', 'closed']);
  });

  it('playing again while hidden: the countdown stops, and starts over at the next pause', () => {
    const p = panel();
    p.life.setMedia('held');
    p.life.close();
    p.advance(9 * 60_000);
    p.life.setMedia('playing');
    p.advance(60 * 60_000);
    expect(p.life.life).toBe('kept');
    p.life.setMedia('held');
    p.advance(KEEP_ALIVE_MS - 1000);
    expect(p.life.life).toBe('kept');
    p.advance(1000);
    expect(p.life.life).toBe('closed');
  });

  it('the same state said again does not restart the countdown', () => {
    const p = panel(1000);
    p.life.setMedia('held');
    p.life.close();
    p.advance(600);
    p.life.setMedia('held');
    p.advance(400);
    expect(p.life.life).toBe('closed');
  });

  it('no source left while hidden (the Navigateur closed, its page changed): unloaded at once', () => {
    for (const m of ['playing', 'held'] as const) {
      const p = panel();
      p.life.setMedia(m);
      p.life.close();
      p.life.setMedia('none');
      expect(p.seen).toEqual(['kept', 'closed']);
      expect(p.pending()).toBe(0);
    }
  });

  it('closed is the end: nothing changes it', () => {
    const p = panel();
    p.life.close();
    p.life.setMedia('playing');
    p.life.open();
    p.life.close();
    expect(p.seen).toEqual(['closed']);
  });
});

describe('opening a hidden panel', () => {
  it('shows it again, the countdown stopped', () => {
    const p = panel();
    p.life.setMedia('held');
    p.life.close();
    p.advance(5 * 60_000);
    p.life.open();
    expect(p.life.life).toBe('open');
    p.advance(KEEP_ALIVE_MS);
    expect(p.life.life).toBe('open');
    expect(p.seen).toEqual(['kept', 'open']);
  });

  it('closed again: a new full delay', () => {
    const p = panel();
    p.life.setMedia('held');
    p.life.close();
    p.advance(9 * 60_000);
    p.life.open();
    p.life.close();
    p.advance(9 * 60_000);
    expect(p.life.life).toBe('kept');
    p.advance(60_000);
    expect(p.life.life).toBe('closed');
  });

  it('open or close twice: nothing more', () => {
    const p = panel();
    p.life.open();
    p.life.setMedia('playing');
    p.life.close();
    p.life.close();
    expect(p.seen).toEqual(['kept']);
  });

  it('the delay is read when the countdown starts', () => {
    let delay = 1000;
    const c = clock();
    const life = panelLife({ onChange: () => undefined, timers: c.timers, delay: () => delay });
    delay = 50;
    life.setMedia('held');
    life.close();
    c.advance(50);
    expect(life.life).toBe('closed');
  });
});

describe('the messages', () => {
  it('only the three words of the player', () => {
    expect(['playing', 'held', 'none'].every(isPanelMedia)).toBe(true);
    expect(isPanelMedia('paused')).toBe(false);
    expect(isPanelMedia(undefined)).toBe(false);
  });
  it('the panel’s state, its fields checked', () => {
    expect(isPanelState({ type: 'slp-panel-state', panel: 'a1', kept: true })).toBe(true);
    expect(isPanelState({ type: 'slp-panel-state', panel: 'a1', kept: 'yes' })).toBe(false);
    expect(isPanelState({ type: 'other', panel: 'a1', kept: true })).toBe(false);
    expect(isPanelState(null)).toBe(false);
  });
});

describe('the words shared with the extension', () => {
  // the extension's service worker and scripts read these names on the device the player already has: a change is a
  // break of the contract, not a rename
  it('are the ones the installed extensions use', () => {
    expect(STORAGE_KEYS).toEqual({
      device: 'slp-device',
      seen: 'slp-seen',
      persist: 'slp-persist',
      open: 'slp-open',
      frameSites: 'slp-frame-sites',
    });
    expect(ALL_SITES).toEqual(['https://*/*', 'http://*/*']);
    expect(TOGGLE_COMMAND).toBe('toggle-panel');
  });
  it('the panel messages of the app: close and media', () => {
    const close: PanelMessage = { type: 'slp-panel-close' };
    const media: PanelMessage = { type: 'slp-panel-media', media: 'playing' };
    expect(JSON.stringify([close, media])).toBe(
      '[{"type":"slp-panel-close"},{"type":"slp-panel-media","media":"playing"}]',
    );
    expect(PANEL_CLOSE).toEqual(close);
    expect([isPanelClose(close), isPanelClose(media), isPanelClose(null), isPanelClose({ type: 'x' })]).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect([
      isPanelMediaMessage(media),
      isPanelMediaMessage({ type: 'slp-panel-media', media: 'loud' }),
      isPanelMediaMessage(close),
    ]).toEqual([true, false, false]);
  });
});
