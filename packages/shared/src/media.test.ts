import { describe, expect, expectTypeOf, it } from 'vitest';
import { mediaFrameMessage, type MediaCommand } from './media.js';
import { MEDIA_COMMANDS, MEDIA_LIMITS } from './media-wire.js';

const ok = {
  link: { name: 'slp-web', depth: 0, origin: 'https://site.test' },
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

describe('MediaCommand', () => {
  it('is a command of the closed list, or a gain', () => {
    expectTypeOf<Extract<MediaCommand, { type: 'command' }>['command']>().toEqualTypeOf<
      (typeof MEDIA_COMMANDS)[number]
    >();
    expectTypeOf<Extract<MediaCommand, { type: 'gain' }>['gain']>().toEqualTypeOf<number>();
    expectTypeOf<MediaCommand['type']>().toEqualTypeOf<'command' | 'gain'>();
    expect(MEDIA_COMMANDS).toEqual(['play', 'pause']);
  });
});
