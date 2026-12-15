import { describe, expect, it } from 'vitest';
import { book, sound } from '../test-support.js';
import { BASE64_GROWTH, outputWeights, pictureSize, soundsWeight, texturesWeight } from './estimate.js';

describe('pictureSize', () => {
  it('scales the box to its long side, never past 1:1', () => {
    expect(pictureSize({ box: { x: 0, y: 0, w: 4000, h: 2000 }, maxSide: 2048 })).toEqual({ w: 2048, h: 1024 });
    expect(pictureSize({ box: { x: 0, y: 0, w: 300, h: 100 }, maxSide: 2048 })).toEqual({ w: 300, h: 100 });
    expect(pictureSize({ box: { x: 0, y: 0, w: 2551, h: 2587 }, maxSide: null })).toEqual({ w: 2551, h: 2587 });
  });
});

describe('outputWeights (F-137, F-143, T-173)', () => {
  it('weighs a 24-page book about as the spec says: a few MB, more in the single file', () => {
    const b = book();
    const w = outputWeights(b, { readerBytes: 200_000 });
    expect(w.publish).toBe(texturesWeight(b));
    expect(w.html).toBe(Math.round(w.publish * BASE64_GROWTH) + 200_000);
    expect(w.site).toBe(w.publish + 200_000);
    for (const x of Object.values(w)) expect(x).toBeGreaterThan(100_000);
    expect(w.pdfPrint).toBeGreaterThan(w.pdfScreen);
  });

  it('weighs more in HD', () => {
    const b = book();
    expect(texturesWeight(b, 'hd')).toBeGreaterThan(texturesWeight(b, 'standard'));
    expect(outputWeights(b, { readerBytes: 0, quality: 'hd' }).html).toBeGreaterThan(
      outputWeights(b, { readerBytes: 0 }).html,
    );
  });

  it('counts each sound file once, in every output that carries sounds', () => {
    const b = book();
    const forest = { ...sound('ambiance'), assetId: 'a'.repeat(64), bytes: 1_000_000 };
    const again = { ...sound('ambiance'), assetId: 'a'.repeat(64), bytes: 1_000_000 };
    const gull = { ...sound('effect'), assetId: 'b'.repeat(64), bytes: 50_000 };
    const loud = { ...b, sound: { ...b.sound, sounds: [forest, again, gull] } };
    expect(soundsWeight(loud)).toBe(1_050_000);
    const quiet = outputWeights(b, { readerBytes: 0 }),
      heard = outputWeights(loud, { readerBytes: 0 });
    expect(heard.publish - quiet.publish).toBe(1_050_000);
    expect(heard.epub - quiet.epub).toBe(1_050_000);
    expect(heard.pdfScreen).toBe(quiet.pdfScreen);
  });
});
