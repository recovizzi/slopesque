// The APNG muxer on hand-built still PNG files (their IDAT payloads are any bytes: the container never reads them;
// the browser's decoding is checked by the e2e suite): the chunk order, the sequence numbers over fcTL and fdAT, the
// CRCs (against Node's own zlib.crc32), the delays, the first frame's colour chunks, and typed refusals.
import { crc32 as zlibCrc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { apngDelay, ApngMuxError, crc32, muxApng, readStillPng, type ApngMuxErrorCode } from './apng-mux.js';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (s: string) => [...s].map(c => c.charCodeAt(0));
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (tag: string, data: number[]) => [
  ...be32(data.length),
  ...ascii(tag),
  ...data,
  ...be32(zlibCrc32(Buffer.from([...ascii(tag), ...data]))),
];
/** IHDR: w, h, depth 8, colour type (6: RGBA), compression, filter, interlace. */
const ihdr = (w: number, h: number, type = 6) => chunk('IHDR', [...be32(w), ...be32(h), 8, type, 0, 0, 0]);
const png = (...chunks: number[][]) => new Uint8Array([...SIGNATURE, ...chunks.flat(), ...chunk('IEND', [])]);
const still = (w: number, h: number, ...idat: number[][]) =>
  png(ihdr(w, h), chunk('sRGB', [0]), ...idat.map(d => chunk('IDAT', d)));

/** The chunks of a PNG: their tag, data, and whether their CRC is right. */
function chunks(b: Uint8Array) {
  expect([...b.subarray(0, 8)]).toEqual(SIGNATURE);
  const out: { tag: string; data: Uint8Array; crcOk: boolean }[] = [];
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let o = 8; o < b.length;) {
    const n = view.getUint32(o);
    const tag = String.fromCharCode(...b.subarray(o + 4, o + 8));
    const crcOk = view.getUint32(o + 8 + n) === zlibCrc32(b.subarray(o + 4, o + 8 + n));
    out.push({ tag, data: b.subarray(o + 8, o + 8 + n), crcOk });
    o += 12 + n;
  }
  return out;
}
const u32 = (d: Uint8Array, o: number) => new DataView(d.buffer, d.byteOffset).getUint32(o);
const u16 = (d: Uint8Array, o: number) => new DataView(d.buffer, d.byteOffset).getUint16(o);

const fails = (code: ApngMuxErrorCode, f: () => unknown) => {
  try {
    f();
  } catch (e) {
    expect(e).toBeInstanceOf(ApngMuxError);
    expect((e as ApngMuxError).code).toBe(code);
    return;
  }
  throw new Error(`no ${code}`);
};

describe('the CRC-32', () => {
  it('is zlib’s', () => {
    for (const s of ['', 'IEND', 'acTL', 'The quick brown fox'])
      expect(crc32(new Uint8Array(ascii(s)))).toBe(zlibCrc32(s));
  });
});

describe('reading a still PNG', () => {
  it('reads its header, its colour chunks before the picture, its IDAT payloads', () => {
    const p = readStillPng(still(4, 3, [1, 2], [3]));
    expect([p.width, p.height]).toEqual([4, 3]);
    expect(p.colour.map(c => c.tag)).toEqual(['sRGB']);
    expect(p.idat.map(d => [...d])).toEqual([[1, 2], [3]]);
  });

  it('refuses what is not a still PNG, with a typed error', () => {
    fails('not-png', () => readStillPng(new Uint8Array([1, 2, 3])));
    fails('truncated', () => readStillPng(still(4, 3, [1]).subarray(0, 30)));
    fails('no-image', () => readStillPng(png(ihdr(4, 3))));
    fails('paletted', () => readStillPng(png(ihdr(4, 3, 3), chunk('IDAT', [1]))));
    fails('animated', () => readStillPng(png(ihdr(4, 3), chunk('acTL', [...be32(1), ...be32(0)]), chunk('IDAT', [1]))));
  });
});

describe('muxing an APNG', () => {
  it('twelve frames of 100 ms: acTL, then fcTL + IDAT, then fcTL + fdAT, sequence numbers in order, CRCs right', () => {
    const frames = Array.from({ length: 12 }, (_, i) => ({ png: still(6, 4, [i, i], [100 + i]), ms: 100 }));
    const out = chunks(muxApng(frames, { loop: 0 }));
    expect(out.every(c => c.crcOk)).toBe(true);
    const tags = out.map(c => c.tag);
    expect(tags.slice(0, 6)).toEqual(['IHDR', 'sRGB', 'acTL', 'fcTL', 'IDAT', 'IDAT']);
    expect(tags.slice(6, 9)).toEqual(['fcTL', 'fdAT', 'fdAT']);
    expect(tags.at(-1)).toBe('IEND');
    expect(tags.filter(t => t === 'fcTL')).toHaveLength(12);
    const actl = out[2]!.data;
    expect([u32(actl, 0), u32(actl, 4)]).toEqual([12, 0]); // 12 frames, played forever
    // the sequence numbers: every fcTL and fdAT, 0 to 34 without a gap (12 fcTL + 11 × 2 fdAT)
    const seqs = out.filter(c => c.tag === 'fcTL' || c.tag === 'fdAT').map(c => u32(c.data, 0));
    expect(seqs).toEqual(Array.from({ length: 34 }, (_, i) => i));
    for (const c of out.filter(c => c.tag === 'fcTL')) {
      const d = c.data;
      expect(d.length).toBe(26);
      expect([u32(d, 4), u32(d, 8), u32(d, 12), u32(d, 16)]).toEqual([6, 4, 0, 0]);
      expect([u16(d, 20), u16(d, 22), d[24], d[25]]).toEqual([100, 1000, 0, 0]); // 100/1000 s, NONE, SOURCE
    }
    // each frame's own bytes, in order: the first in IDAT, the others in fdAT after their sequence number
    expect(out.filter(c => c.tag === 'IDAT').map(c => [...c.data])).toEqual([[0, 0], [100]]);
    const fdat = out.filter(c => c.tag === 'fdAT').map(c => [...c.data.subarray(4)]);
    expect(fdat.slice(0, 4)).toEqual([[1, 1], [101], [2, 2], [102]]);
    expect(fdat.at(-1)).toEqual([111]);
  });

  it('writes the whole file exactly for two frames', () => {
    const a = still(2, 1, [7]);
    const b = still(2, 1, [8, 9]);
    const out = muxApng(
      [
        { png: a, ms: 250 },
        { png: b, ms: 70_000 },
      ],
      { loop: 3 },
    );
    const fctl = (seq: number, num: number, den: number) =>
      chunk('fcTL', [
        ...be32(seq),
        ...be32(2),
        ...be32(1),
        ...be32(0),
        ...be32(0),
        num >> 8,
        num & 255,
        den >> 8,
        den & 255,
        0,
        0,
      ]);
    const expected = [
      ...SIGNATURE,
      ...ihdr(2, 1),
      ...chunk('sRGB', [0]),
      ...chunk('acTL', [...be32(2), ...be32(3)]),
      ...fctl(0, 250, 1000),
      ...chunk('IDAT', [7]),
      ...fctl(1, 7000, 100), // 70 s: centiseconds
      ...chunk('fdAT', [...be32(2), 8, 9]),
      ...chunk('IEND', []),
    ];
    expect([...out]).toEqual(expected);
  });

  it('delays: milliseconds, centiseconds past 65 s, a typed refusal past 655 s', () => {
    expect(apngDelay(20)).toEqual([20, 1000]);
    expect(apngDelay(65_535)).toEqual([65_535, 1000]);
    expect(apngDelay(65_540)).toEqual([6554, 100]);
    fails('bad-duration', () => apngDelay(700_000));
    fails('bad-duration', () => apngDelay(-1));
  });

  it('refuses malformed input with a typed error', () => {
    const a = still(2, 1, [7]);
    fails('no-frames', () => muxApng([], { loop: 0 }));
    fails('bad-loop', () => muxApng([{ png: a, ms: 1 }], { loop: -1 }));
    fails('mismatch', () =>
      muxApng(
        [
          { png: a, ms: 1 },
          { png: still(3, 1, [7]), ms: 1 },
        ],
        { loop: 0 },
      ),
    );
    fails('not-png', () =>
      muxApng(
        [
          { png: a, ms: 1 },
          { png: new Uint8Array(4), ms: 1 },
        ],
        { loop: 0 },
      ),
    );
  });
});
