// The muxer on hand-built still WebP files: their bitstreams are only headers (a VP8 key frame's start code and
// size, a VP8L signature and size), enough for the container; sharp reads real ones in the server's test.
import { describe, expect, it } from 'vitest';
import { muxAnimatedWebp, readStillWebp, WebpMuxError, type WebpMuxErrorCode } from './webp-mux.js';

const ascii = (s: string) => [...s].map(c => c.charCodeAt(0));
const le = (n: number, size: number) => Array.from({ length: size }, (_, i) => Math.floor(n / 2 ** (8 * i)) & 255);
const chunk = (tag: string, payload: number[]) => [
  ...ascii(tag),
  ...le(payload.length, 4),
  ...payload,
  ...(payload.length & 1 ? [0] : []),
];
const riff = (...chunks: number[][]) => {
  const body = chunks.flat();
  return new Uint8Array([...ascii('RIFF'), ...le(4 + body.length, 4), ...ascii('WEBP'), ...body]);
};
/** A VP8 key frame (frame tag with bit 0 clear, start code 9d 01 2a, 14-bit sizes) and one byte: 11 bytes. */
const vp8 = (w: number, h: number) => [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, ...le(w, 2), ...le(h, 2), 0xaa];
/** A VP8L header (signature 2f, w − 1 and h − 1 on 14 bits, the alpha hint, version 0) and two bytes: 7 bytes. */
const vp8l = (w: number, h: number, alpha: boolean) => [
  0x2f,
  ...le((w - 1) | ((h - 1) << 14) | (alpha ? 1 << 28 : 0), 4),
  0xbb,
  0xcc,
];
const ALPH = [0x00, 0x11, 0x22];
const vp8x = (w: number, h: number, flags: number) => [flags, 0, 0, 0, ...le(w - 1, 3), ...le(h - 1, 3)];

const lossy = riff(chunk('VP8 ', vp8(4, 3)));
const lossless = riff(chunk('VP8L', vp8l(4, 3, true)));
const extended = riff(
  chunk('VP8X', vp8x(4, 3, 0x10 | 0x08)),
  chunk('ALPH', ALPH),
  chunk('VP8 ', vp8(4, 3)),
  chunk('EXIF', [1, 2, 3, 4]),
);

const fails = (code: WebpMuxErrorCode, f: () => unknown) => {
  try {
    f();
  } catch (e) {
    expect(e).toBeInstanceOf(WebpMuxError);
    expect((e as WebpMuxError).code).toBe(code);
    return;
  }
  throw new Error(`no ${code}`);
};
const options = { width: 4, height: 3, loop: 0, background: null };

describe('reading a still WebP', () => {
  it('reads the three kinds: lossy, lossless, extended with alpha (other chunks left out)', () => {
    expect(readStillWebp(lossy)).toEqual({
      width: 4,
      height: 3,
      alpha: false,
      chunks: [{ tag: 'VP8 ', data: new Uint8Array(vp8(4, 3)) }],
    });
    expect(readStillWebp(lossless)).toMatchObject({ width: 4, height: 3, alpha: true });
    expect(readStillWebp(riff(chunk('VP8L', vp8l(300, 5000, false))))).toMatchObject({ width: 300, height: 5000 });
    const ext = readStillWebp(extended);
    expect(ext).toMatchObject({ width: 4, height: 3, alpha: true });
    expect(ext.chunks.map(c => [c.tag, [...c.data]])).toEqual([
      ['ALPH', ALPH],
      ['VP8 ', vp8(4, 3)],
    ]);
    const lone = readStillWebp(
      riff(chunk('VP8X', vp8x(4, 3, 0x10)), chunk('ALPH', ALPH), chunk('VP8L', vp8l(4, 3, false))),
    );
    expect(lone.chunks.map(c => c.tag)).toEqual(['VP8L']);
  });

  it('refuses what is not a still WebP, with a typed error', () => {
    fails('not-webp', () => readStillWebp(new Uint8Array([1, 2, 3])));
    fails('not-webp', () => readStillWebp(new Uint8Array([...ascii('RIFF'), 4, 0, 0, 0, ...ascii('WAVE')])));
    const cut = lossy.slice(0, lossy.length - 4);
    fails('truncated', () => readStillWebp(cut));
    const long = lossy.slice();
    long[16] = 200; // the VP8 chunk's size past the RIFF end
    fails('truncated', () => readStillWebp(long));
    fails('animated', () => readStillWebp(riff(chunk('VP8X', vp8x(4, 3, 0x02)), chunk('VP8 ', vp8(4, 3)))));
    fails('animated', () => readStillWebp(riff(chunk('ANIM', [0, 0, 0, 0, 0, 0]))));
    fails('no-image', () => readStillWebp(riff(chunk('EXIF', [1, 2]))));
    const inter = vp8(4, 3);
    inter[0] |= 1;
    fails('bad-bitstream', () => readStillWebp(riff(chunk('VP8 ', inter))));
    fails('bad-bitstream', () => readStillWebp(riff(chunk('VP8 ', [0x30, 0, 0, 0x9d, 0x01, 0x2b, 4, 0, 3, 0]))));
    fails('bad-bitstream', () => readStillWebp(riff(chunk('VP8 ', vp8(0, 3)))));
    fails('bad-bitstream', () => readStillWebp(riff(chunk('VP8L', [0x2e, 0, 0, 0, 0]))));
    fails('bad-bitstream', () => readStillWebp(riff(chunk('VP8L', [0x2f, 0, 0, 0, 0x20]))));
  });
});

describe('muxing an animated WebP', () => {
  it('writes every header byte: RIFF, VP8X, ANIM, one ANMF per frame, odd chunks padded', () => {
    const out = muxAnimatedWebp(
      [
        { webp: lossy, ms: 100 },
        { webp: lossless, ms: 250.4 },
        { webp: extended, ms: 70_000 },
      ],
      { width: 4, height: 3, loop: 0, background: '#11223344' },
    );
    const expected = [
      ...ascii('RIFF'),
      ...[176, 0, 0, 0], // 184 bytes − 8
      ...ascii('WEBP'),
      ...ascii('VP8X'),
      ...[10, 0, 0, 0],
      0x12, // alpha (a frame has it) | animation
      ...[0, 0, 0],
      ...[3, 0, 0], // width − 1
      ...[2, 0, 0], // height − 1
      ...ascii('ANIM'),
      ...[6, 0, 0, 0],
      ...[0x33, 0x22, 0x11, 0x44], // B G R A
      ...[0, 0], // loop forever
      ...ascii('ANMF'),
      ...[36, 0, 0, 0], // 16 + VP8 (8 + 11 + 1)
      ...[0, 0, 0, 0, 0, 0], // offset 0, 0
      ...[3, 0, 0, 2, 0, 0], // 4 × 3
      ...[100, 0, 0],
      0x02, // do not blend, no disposal
      ...ascii('VP8 '),
      ...[11, 0, 0, 0],
      ...vp8(4, 3),
      0,
      ...ascii('ANMF'),
      ...[32, 0, 0, 0], // 16 + VP8L (8 + 7 + 1)
      ...[0, 0, 0, 0, 0, 0],
      ...[3, 0, 0, 2, 0, 0],
      ...[250, 0, 0],
      0x02,
      ...ascii('VP8L'),
      ...[7, 0, 0, 0],
      ...vp8l(4, 3, true),
      0,
      ...ascii('ANMF'),
      ...[48, 0, 0, 0], // 16 + ALPH (8 + 3 + 1) + VP8 (8 + 11 + 1)
      ...[0, 0, 0, 0, 0, 0],
      ...[3, 0, 0, 2, 0, 0],
      ...[0x70, 0x11, 0x01], // 70 000 ms on 24 bits
      0x02,
      ...ascii('ALPH'),
      ...[3, 0, 0, 0],
      ...ALPH,
      0,
      ...ascii('VP8 '),
      ...[11, 0, 0, 0],
      ...vp8(4, 3),
      0,
    ];
    expect(expected).toHaveLength(184);
    expect([...out]).toEqual(expected);
  });

  it('sets no alpha flag without alpha; a transparent background; a frame smaller than the canvas; a loop count', () => {
    const out = muxAnimatedWebp([{ webp: riff(chunk('VP8 ', vp8(2, 1))), ms: 0 }], {
      width: 800,
      height: 600,
      loop: 3,
      background: null,
    });
    expect([...out.subarray(20, 30)]).toEqual([0x02, 0, 0, 0, 0x1f, 0x03, 0, 0x57, 0x02, 0]);
    expect([...out.subarray(38, 44)]).toEqual([0, 0, 0, 0, 3, 0]);
    expect([...out.subarray(58, 70)]).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0x02, ...ascii('VP')]);
    expect(out.length % 2).toBe(0);
    expect(out[4] | (out[5] << 8)).toBe(out.length - 8);
  });

  it('twelve frames of 100 ms read back: animated, looping forever, each ANMF its own frame’s picture, in order', () => {
    // what the browser writes: lossy, lossy with alpha (VP8X + ALPH), lossless; frames told apart by their last byte
    const kinds = [
      (i: number) => riff(chunk('VP8 ', [...vp8(4, 3).slice(0, -1), i])),
      (i: number) => riff(chunk('VP8X', vp8x(4, 3, 0x10)), chunk('ALPH', [i]), chunk('VP8 ', vp8(4, 3))),
      (i: number) => riff(chunk('VP8L', [...vp8l(4, 3, true).slice(0, -1), i])),
    ];
    const frames = Array.from({ length: 12 }, (_, i) => ({ webp: kinds[i % 3]!(i), ms: 100 }));
    const out = muxAnimatedWebp(frames, options);
    const read = (o: number) => ({
      tag: String.fromCharCode(...out.subarray(o, o + 4)),
      size: out[o + 4]! | (out[o + 5]! << 8) | (out[o + 6]! << 16) | (out[o + 7]! << 24),
    });
    const top: { tag: string; at: number; size: number }[] = [];
    for (let o = 12; o < out.length;) {
      const c = read(o);
      top.push({ ...c, at: o + 8 });
      o += 8 + c.size + (c.size & 1);
    }
    expect(top.map(c => c.tag)).toEqual(['VP8X', 'ANIM', ...Array<string>(12).fill('ANMF')]);
    expect(out[top[0]!.at]! & 0x12).toBe(0x12); // animation and alpha
    expect([out[top[1]!.at + 4], out[top[1]!.at + 5]]).toEqual([0, 0]); // loop forever
    top.slice(2).forEach((c, i) => {
      const d = out.subarray(c.at, c.at + c.size);
      expect(d[12]! | (d[13]! << 8) | (d[14]! << 16)).toBe(100);
      // the frame's image chunks as the still had them
      const still = readStillWebp(frames[i]!.webp);
      let o = 16;
      for (const s of still.chunks) {
        expect(read(c.at + o).tag).toBe(s.tag);
        expect([...d.subarray(o + 8, o + 8 + s.data.length)]).toEqual([...s.data]);
        o += 8 + s.data.length + (s.data.length & 1);
      }
      expect(o).toBe(c.size);
    });
  });

  it('refuses malformed input with a typed error', () => {
    fails('no-frames', () => muxAnimatedWebp([], options));
    fails('bad-size', () => muxAnimatedWebp([{ webp: lossy, ms: 1 }], { ...options, width: 0 }));
    fails('bad-size', () => muxAnimatedWebp([{ webp: lossy, ms: 1 }], { ...options, height: 2 ** 24 + 1 }));
    fails('bad-size', () => muxAnimatedWebp([{ webp: lossy, ms: 1 }], { ...options, width: 1.5 }));
    fails('bad-loop', () => muxAnimatedWebp([{ webp: lossy, ms: 1 }], { ...options, loop: 70_000 }));
    fails('bad-background', () => muxAnimatedWebp([{ webp: lossy, ms: 1 }], { ...options, background: 'red' }));
    fails('bad-duration', () => muxAnimatedWebp([{ webp: lossy, ms: -1 }], options));
    fails('bad-duration', () => muxAnimatedWebp([{ webp: lossy, ms: 2 ** 24 }], options));
    fails('bad-duration', () => muxAnimatedWebp([{ webp: lossy, ms: NaN }], options));
    fails('too-large', () => muxAnimatedWebp([{ webp: lossy, ms: 1 }], { ...options, width: 3 }));
    fails('not-webp', () =>
      muxAnimatedWebp(
        [
          { webp: lossy, ms: 1 },
          { webp: new Uint8Array(4), ms: 1 },
        ],
        options,
      ),
    );
  });
});
