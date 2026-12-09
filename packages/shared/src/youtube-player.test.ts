import { describe, expect, it } from 'vitest';
import { YOUTUBE_ID, youtubeMessage, youtubePlayerPath, youtubeState, youtubeVolume } from './youtube-player.js';

describe("the chat's YouTube player", () => {
  it('takes an 11-character id only', () => {
    expect(YOUTUBE_ID.test('dQw4w9WgXcQ')).toBe(true);
    expect(YOUTUBE_ID.test('dQw4w9WgXc')).toBe(false);
    expect(YOUTUBE_ID.test('dQw4w9WgXcQ/../x')).toBe(false);
    expect(YOUTUBE_ID.test('<script>abc')).toBe(false);
    expect(youtubePlayerPath('dQw4w9WgXcQ')).toBe('/embed/youtube/dQw4w9WgXcQ');
  });
  it("reads the page's messages, nothing else", () => {
    expect(youtubeMessage.safeParse({ type: 'slp-youtube-ready', title: 'Une vidéo' }).success).toBe(true);
    expect(youtubeMessage.safeParse({ type: 'slp-youtube-state', state: 1, muted: false, volume: 80 }).success).toBe(
      true,
    );
    expect(youtubeMessage.safeParse({ type: 'slp-youtube-state', state: 9, muted: false, volume: 80 }).success).toBe(
      false,
    );
    expect(youtubeMessage.safeParse({ type: 'slp-other-ready', title: '' }).success).toBe(false);
    expect(youtubeMessage.safeParse({ type: 'ready', title: '' }).success).toBe(false);
    expect(youtubeMessage.safeParse({ slp: 'yt', type: 'ready', title: '' }).success).toBe(false); // the former form
    expect(youtubeMessage.safeParse('{"type":"slp-youtube-ready"}').success).toBe(false);
  });
  it("maps YouTube's states to a source's", () => {
    expect(youtubeState(1, 'paused')).toBe('playing');
    expect(youtubeState(2, 'playing')).toBe('paused');
    expect(youtubeState(0, 'playing')).toBe('ended');
    expect(youtubeState(3, 'playing')).toBe('playing'); // buffering while playing
    expect(youtubeState(3, 'paused')).toBe('paused'); // buffering before the first frame
    expect(youtubeState(-1, 'paused')).toBe('paused');
    expect(youtubeState(5, 'paused')).toBe('paused');
  });
  it('gives the master volume as the player’s', () => {
    expect(youtubeVolume({ volume: 100, muted: false })).toBe(100);
    expect(youtubeVolume({ volume: 50, muted: false })).toBe(25);
    expect(youtubeVolume({ volume: 80, muted: true })).toBe(0);
  });
});
