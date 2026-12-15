// The writer's parts: the sRGB profile (its structure; its colours were checked once against LittleCMS, through
// Java's ICC_ColorSpace: within 4e-4 of the standard's sRGB), what is read of a JPEG, the marks of a printer's page.
import { describe, expect, it } from 'vitest';
import { srgbProfile, srgbToLinear } from './icc.js';
import { jpegInfo } from './jpeg.js';
import { foldMarks, MARK_GAP_MM, MARK_LENGTH_MM, trimMarks } from './marks.js';
import { flatJpeg } from './pdf-test-support.js';

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const sig = (b: Uint8Array, at: number) => String.fromCharCode(...b.subarray(at, at + 4));
const s15 = (b: Uint8Array, at: number) => view(b).getInt32(at) / 65536;

describe('the sRGB profile', () => {
  const p = srgbProfile();
  const tags = Array.from({ length: view(p).getUint32(128) }, (_, i) => {
    const at = 132 + 12 * i;
    return { sig: sig(p, at), offset: view(p).getUint32(at + 4), size: view(p).getUint32(at + 8) };
  });
  const tag = (s: string) => tags.find(t => t.sig === s)!;

  it('is an ICC v2 display profile, RGB to XYZ, its size its own, the same every time', () => {
    expect(view(p).getUint32(0)).toBe(p.length);
    expect([sig(p, 12), sig(p, 16), sig(p, 20), sig(p, 36)]).toEqual(['mntr', 'RGB ', 'XYZ ', 'acsp']);
    expect(p[8]).toBe(2);
    expect(srgbProfile()).toEqual(p);
  });

  it('holds every tag a display profile needs, each inside the file and aligned', () => {
    expect(tags.map(t => t.sig)).toEqual(['desc', 'cprt', 'wtpt', 'rXYZ', 'gXYZ', 'bXYZ', 'rTRC', 'gTRC', 'bTRC']);
    for (const t of tags) {
      expect(t.offset % 4).toBe(0);
      expect(t.offset + t.size).toBeLessThanOrEqual(p.length);
    }
    expect(tag('rTRC').offset).toBe(tag('bTRC').offset);
    expect(String.fromCharCode(...p.subarray(tag('desc').offset + 12, tag('desc').offset + 29))).toBe(
      'sRGB IEC61966-2.1',
    );
  });

  it('adds its colorants up to the D50 white, and its tone curve is sRGB’s', () => {
    const sum = [0, 4, 8].map(k => ['rXYZ', 'gXYZ', 'bXYZ'].reduce((s, t) => s + s15(p, tag(t).offset + 8 + k), 0));
    const white = [0, 4, 8].map(k => s15(p, tag('wtpt').offset + 8 + k));
    sum.forEach((v, i) => expect(v).toBeCloseTo(white[i], 3));
    expect(white[1]).toBe(1);
    const curve = tag('rTRC').offset;
    expect(sig(p, curve)).toBe('curv');
    const n = view(p).getUint32(curve + 8);
    const at = (i: number) => view(p).getUint16(curve + 12 + 2 * i) / 65535;
    expect([at(0), at(n - 1)]).toEqual([0, 1]);
    expect(at(512)).toBeCloseTo(srgbToLinear(512 / (n - 1)), 4);
    for (let i = 1; i < n; i++) expect(at(i)).toBeGreaterThanOrEqual(at(i - 1));
  });
});

describe('a JPEG’s frame header', () => {
  it('gives its size and channels, and nothing for what is not a JPEG', () => {
    expect(jpegInfo(flatJpeg(37, 21))).toEqual({ width: 37, height: 21, components: 3 });
    expect(jpegInfo(Uint8Array.of(0xff, 0xd8, 0xff, 0xd9))).toBeNull();
    expect(jpegInfo(Uint8Array.of(0x89, 0x50, 0x4e, 0x47))).toBeNull();
    expect(jpegInfo(flatJpeg(8, 8).subarray(0, 30))).toBeNull();
  });
});

describe('the marks of a printer’s page', () => {
  const bleed = { x: 10, y: 10, w: 100, h: 50 };
  const trim = { x: 13, y: 13, w: 94, h: 44 };

  it('prolongs the four edges of the finished page beyond the bleed', () => {
    const marks = trimMarks(trim, bleed);
    expect(marks).toHaveLength(8);
    expect(marks[0]).toEqual({ x1: 13, y1: 10 - MARK_GAP_MM - MARK_LENGTH_MM, x2: 13, y2: 10 - MARK_GAP_MM });
    expect(marks.at(-1)).toEqual({ x1: 111, y1: 57, x2: 116, y2: 57 });
  });

  it('marks the folds above and below the bleed', () => {
    expect(foldMarks([40, 60], bleed).map(l => [l.x1, l.y1, l.y2])).toEqual([
      [40, 4, 9],
      [40, 61, 66],
      [60, 4, 9],
      [60, 61, 66],
    ]);
  });
});
