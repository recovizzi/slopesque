// The chat's YouTube player page (openspec: fix-chat-youtube): the preview gives the video's id (read again from the
// link for a preview kept before), the page refuses any other id, and its script — run here in a sandbox against a
// stand-in of YouTube's IFrame API — plays after setting the starting volume, tells the state to the frame above and
// takes the commands of that frame only.
import vm from 'node:vm';
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { LinkPreview } from '@slopesque/shared';
import { previewView } from '../src/messages/message-views.js';
import { YoutubePageController } from '../src/external/youtube-page.controller.js';
import { YOUTUBE_PAGE, YOUTUBE_PAGE_HEADERS, YOUTUBE_SCRIPT } from '../src/external/youtube-page.js';

const ID = 'dQw4w9WgXcQ';

describe('the preview of a video', () => {
  it('gives the YouTube id, read from the link (a preview kept with a player address too)', () => {
    const kept: LinkPreview = Object.assign(
      { kind: 'video' as const, url: `https://youtu.be/${ID}`, site: 'YouTube', title: 'Une vidéo', text: null },
      { image: null, videoId: null, embed: `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1` },
    );
    expect(previewView(kept, false).videoId).toBe(ID);
    expect(previewView(kept, false)).not.toHaveProperty('embed');
  });
  it('none for a card, or a link without a valid id', () => {
    const card: LinkPreview = {
      kind: 'card',
      url: 'https://fr.wikipedia.org/wiki/Tarot',
      site: 'Wikipédia',
      title: 'Tarot',
      text: null,
      image: null,
      videoId: null,
    };
    expect(previewView(card, false).videoId).toBeNull();
    expect(previewView({ ...card, kind: 'video', url: 'https://www.youtube.com/watch?v=short' }, false).videoId).toBe(
      null,
    );
  });
});

describe('the player page', () => {
  const c = new YoutubePageController();
  it('only for a YouTube id', () => {
    expect(c.page(ID)).toBe(YOUTUBE_PAGE);
    for (const bad of ['short', `${ID}x`, '..%2F..%2Fapi', '<script>xx'])
      expect(() => c.page(bad)).toThrow(NotFoundException);
  });
  it('no inline script; its CSP lets only YouTube in', () => {
    expect(YOUTUBE_PAGE).toContain('<script src="../youtube.js"></script>');
    expect(YOUTUBE_PAGE).not.toMatch(/<script>/);
    const csp = YOUTUBE_PAGE_HEADERS['Content-Security-Policy'];
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self' https://www.youtube.com");
    expect(csp).toContain('frame-src https://www.youtube-nocookie.com');
    expect(YOUTUBE_PAGE_HEADERS['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });
});

/** The script run in a sandbox: `location` of the page, a parent, a stand-in YT.Player. */
function run(path: string) {
  const sent: Record<string, unknown>[] = [];
  const listeners: ((e: { source: unknown; data: unknown }) => void)[] = [];
  const scripts: { src: string }[] = [];
  const parent = { postMessage: (m: Record<string, unknown>, to: string) => sent.push({ ...m, to }) };
  const calls: string[] = [];
  let state = -1,
    volume = 100,
    events: { onReady(): void; onStateChange(): void } | null = null;
  const player = {
    getPlayerState: () => state,
    isMuted: () => false,
    getVolume: () => volume,
    getVideoData: () => ({ title: 'Never Gonna Give You Up' }),
    setVolume: (v: number) => {
      calls.push(`volume ${v}`);
      volume = v;
    },
    playVideo: () => {
      calls.push('play');
      state = 1;
    },
    pauseVideo: () => {
      calls.push('pause');
      state = 2;
    },
  };
  const url = new URL(`https://slopesque.example${path}`);
  const window: Record<string, unknown> = {};
  const context = vm.createContext({
    window,
    parent,
    location: {
      pathname: url.pathname,
      search: url.search,
      ancestorOrigins: { 0: 'chrome-extension://abc', length: 1 },
    },
    URLSearchParams,
    setInterval: () => 0,
    addEventListener: (_: string, f: (e: { source: unknown; data: unknown }) => void) => listeners.push(f),
    document: { createElement: () => ({ src: '' }), head: { append: (s: { src: string }) => scripts.push(s) } },
    YT: {
      Player: class {
        constructor(_el: string, o: { videoId: string; host: string; events: typeof events }) {
          calls.push(`player ${o.videoId} ${o.host}`);
          events = o.events;
          return player;
        }
      },
    },
  });
  vm.runInContext(YOUTUBE_SCRIPT, context);
  return {
    sent,
    calls,
    scripts,
    api: () => (window.onYouTubeIframeAPIReady as () => void)(),
    ready: () => events?.onReady(),
    message: (data: unknown, source: unknown = parent) => listeners.forEach(f => f({ source, data })),
  };
}

describe("the page's script", () => {
  it("loads the IFrame API, makes the nocookie player, plays after setting the panel's volume", () => {
    const p = run(`/embed/youtube/${ID}?volume=25`);
    expect(p.scripts.map(s => s.src)).toEqual(['https://www.youtube.com/iframe_api']);
    p.api();
    expect(p.calls).toEqual([`player ${ID} https://www.youtube-nocookie.com`]);
    p.ready();
    expect(p.calls.slice(1)).toEqual(['volume 25', 'play']);
    expect(p.sent).toEqual([
      { type: 'slp-youtube-ready', title: 'Never Gonna Give You Up', to: 'chrome-extension://abc' },
      { type: 'slp-youtube-state', state: 1, muted: false, volume: 25, to: 'chrome-extension://abc' },
    ]);
  });
  it('without a volume asked, keeps the player’s own', () => {
    const p = run(`/embed/youtube/${ID}`);
    p.api();
    p.ready();
    expect(p.calls.slice(1)).toEqual(['play']);
  });
  it('takes the commands of the frame above only, and tells the new state', () => {
    const p = run(`/embed/youtube/${ID}`);
    p.api();
    p.ready();
    p.message({ type: 'slp-youtube-command', command: 'pause' }, { other: true });
    p.message({ command: 'pause' });
    p.message({ slp: 'yt', command: 'pause' }); // the former form
    p.message({ type: 'slp-youtube-volume', volume: 140 });
    p.message({ type: 'slp-youtube-command', volume: 9 }); // a volume is no command
    expect(p.calls.slice(1)).toEqual(['play']);
    p.message({ type: 'slp-youtube-command', command: 'pause' });
    p.message({ type: 'slp-youtube-volume', volume: 9 });
    expect(p.calls.slice(1)).toEqual(['play', 'pause', 'volume 9']);
    expect(p.sent.at(-1)).toMatchObject({ type: 'slp-youtube-state', state: 2, volume: 9 });
  });
  it('does nothing for a page without a YouTube id', () => {
    const p = run('/embed/youtube/bad');
    expect(p.scripts).toEqual([]);
  });
});
