import { CARD_SHAPES } from '@slopesque/shared';
import { describe, expect, it } from 'vitest';
import { fitSide, FORMATS, formatSize } from './formats.js';
import { ANIM_LIMITS, clampDelay, DRAW_FORMATS, FULL_PROFILE, HOST_TOOLS, MAX_SIDE, TOOL_IDS } from './profile.js';
import { FORMAT_KEYS } from './schema.js';

describe('formats', () => {
  it('lists the user’s formats, the cards from their shapes ×8', () => {
    expect(FORMAT_KEYS).toEqual(['free', 'square', 'wide', 'sticker', 'emoji', 'trump', 'back', 'fixed']);
    const sizes = Object.fromEntries(FORMAT_KEYS.map(k => [k, `${FORMATS[k].width}×${FORMATS[k].height}`]));
    expect(sizes).toEqual({
      free: '1024×768',
      square: '1024×1024',
      wide: '1280×720',
      sticker: '320×320',
      emoji: '128×128',
      trump: '424×616',
      back: '480×672',
      fixed: '1024×1024',
    });
    expect(FORMATS.trump.width / FORMATS.trump.height).toBeCloseTo(CARD_SHAPES.trump.w / CARD_SHAPES.trump.h);
    expect(FORMAT_KEYS.filter(k => FORMATS[k].grows)).toEqual(['free']);
  });

  it('caps an animated canvas to 800, ratio kept; never scales up', () => {
    expect(formatSize('free', ANIM_LIMITS.side)).toEqual({ width: 800, height: 600 });
    expect(formatSize('wide', ANIM_LIMITS.side)).toEqual({ width: 800, height: 450 });
    expect(formatSize('back', ANIM_LIMITS.side)).toEqual({ width: 480, height: 672 });
    expect(formatSize('wide', MAX_SIDE)).toEqual({ width: 1280, height: 720 });
    expect(fitSide({ width: 100, height: 50 }, 2048)).toEqual({ width: 100, height: 50 });
    expect(fitSide({ width: 5000, height: 1 }, 2048)).toEqual({ width: 2048, height: 1 });
  });
});

describe('profile', () => {
  it('the full profile has every tool but the hosts’ (« Insérer »), every format and V1 effect, the decided limits', () => {
    expect([...FULL_PROFILE.tools].sort()).toEqual(TOOL_IDS.filter(t => t !== 'insert').sort());
    expect(HOST_TOOLS).toEqual(['insert']);
    expect(TOOL_IDS).toHaveLength(14);
    expect(FULL_PROFILE.formats).toEqual(FORMAT_KEYS.filter(k => k !== 'fixed'));
    expect(FULL_PROFILE.formats).toBe(DRAW_FORMATS);
    expect(FULL_PROFILE.nudge).toEqual({ step: 1, far: 10, unit: { name: 'px', px: 1 } });
    expect(FULL_PROFILE.rich).toBeNull();
    expect([...FULL_PROFILE.effects].sort()).toEqual(['blur', 'glass', 'gradient', 'grain', 'shadow']);
    expect(FULL_PROFILE.limits).toEqual({
      layers: 10,
      allLayers: 40,
      projectBytes: 40 * 1024 * 1024,
      side: MAX_SIDE,
      history: 50,
      historyBytes: 150 * 1024 * 1024,
      keptHistory: 10,
      inkStrokes: 500,
    });
    expect(ANIM_LIMITS).toMatchObject({ side: 800, frames: 150, ms: 20_000, pixels: 40e6, modestPixels: 20e6 });
    expect(ANIM_LIMITS.evolution).toBe(true);
    expect(FULL_PROFILE.comp).toEqual({ depth: 3 });
  });

  it('brings a delay into 20 ms – 10 s by steps of 10', () => {
    expect([5, 24, 26, 100, 12_345, Number.NaN].map(n => clampDelay(n, ANIM_LIMITS))).toEqual([
      20, 20, 30, 100, 10_000, 100,
    ]);
  });
});
