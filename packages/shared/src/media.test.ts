import { describe, expect, it } from 'vitest';
import { mediaCommand, mediaFrameMessage } from './media.js';
import { MEDIA_LIMITS } from './media-wire.js';

const ok = {
  link: { name: 'slp:web', depth: 0, origin: 'https://site.test' },
  title: 'Une vidéo',
  site: 'site.test',
  media: { state: 'playing', audible: true },
};

describe('mediaFrameMessage', () => {
  it('takes a frame’s state, and a hello without media', () => {
    expect(mediaFrameMessage.safeParse(ok).success).toBe(true);
    expect(mediaFrameMessage.safeParse({ ...ok, media: null }).success).toBe(true);
    expect(mediaFrameMessage.safeParse({ ...ok, link: { ...ok.link, name: null, depth: 2 } }).success).toBe(true);
  });
  it('refuses an unknown state, a title too long, a missing field', () => {
    expect(mediaFrameMessage.safeParse({ ...ok, media: { state: 'loud', audible: true } }).success).toBe(false);
    expect(mediaFrameMessage.safeParse({ ...ok, title: 'x'.repeat(MEDIA_LIMITS.title + 1) }).success).toBe(false);
    const { site: _site, ...noSite } = ok;
    expect(mediaFrameMessage.safeParse(noSite).success).toBe(false);
    expect(mediaFrameMessage.safeParse({ ...ok, link: { ...ok.link, depth: -1 } }).success).toBe(false);
  });
});

describe('mediaCommand', () => {
  it('takes play, pause and a gain from 0 to 1', () => {
    expect(mediaCommand.safeParse({ type: 'command', command: 'play' }).success).toBe(true);
    expect(mediaCommand.safeParse({ type: 'command', command: 'pause' }).success).toBe(true);
    expect(mediaCommand.safeParse({ type: 'gain', gain: 0.25 }).success).toBe(true);
  });
  it('refuses anything else', () => {
    expect(mediaCommand.safeParse({ type: 'command', command: 'seek' }).success).toBe(false);
    expect(mediaCommand.safeParse({ type: 'gain', gain: 1.5 }).success).toBe(false);
    expect(mediaCommand.safeParse({ type: 'eval', code: '1' }).success).toBe(false);
  });
});
