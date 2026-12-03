import { describe, expect, it } from 'vitest';
import { DEFAULT_SOUND, masterGain, soundSettings, toggleMute, withVolume } from './media-wire.js';

describe('the master volume', () => {
  it('is perceived: (v / 100)², 0 when muted', () => {
    expect(masterGain({ volume: 100, muted: false })).toBe(1);
    expect(masterGain({ volume: 50, muted: false })).toBe(0.25);
    expect(masterGain({ volume: 0, muted: false })).toBe(0);
    expect(masterGain({ volume: 80, muted: true })).toBe(0);
    expect(masterGain({ volume: 140, muted: false })).toBe(1);
  });
  it('mute keeps the volume, unmute restores it', () => {
    const muted = toggleMute({ ...DEFAULT_SOUND, volume: 70 });
    expect(muted).toEqual({ ...DEFAULT_SOUND, volume: 70, muted: true });
    expect(toggleMute(muted)).toEqual({ ...DEFAULT_SOUND, volume: 70, muted: false });
  });
  it('at 0, the speaker brings the sound back at 50', () => {
    expect(toggleMute({ ...DEFAULT_SOUND, volume: 0 })).toEqual({ ...DEFAULT_SOUND, volume: 50 });
    expect(toggleMute({ ...DEFAULT_SOUND, volume: 0, muted: true })).toEqual({ ...DEFAULT_SOUND, volume: 50 });
  });
  it('a new volume unmutes, held to 0…100', () => {
    expect(withVolume({ ...DEFAULT_SOUND, muted: true }, 35)).toEqual({ ...DEFAULT_SOUND, volume: 35 });
    expect(withVolume(DEFAULT_SOUND, -4).volume).toBe(0);
    expect(withVolume(DEFAULT_SOUND, 104.6).volume).toBe(100);
  });
  it('reads the device’s value, the default for what is unknown', () => {
    expect(soundSettings(null)).toEqual(DEFAULT_SOUND);
    expect(soundSettings({ volume: 40, muted: true, player: false })).toEqual({
      volume: 40,
      muted: true,
      player: false,
    });
    expect(soundSettings({ volume: 'loud', muted: 1 })).toEqual(DEFAULT_SOUND);
  });
});
