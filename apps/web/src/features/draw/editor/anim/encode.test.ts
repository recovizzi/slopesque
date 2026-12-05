// The animated outputs' orchestration (add-draw-app 4.10, 6.9), on a fake renderer: every frame rendered once, in
// order; the stills assembled into one animated WebP that parses back (VP8X animated, ANIM looping, one ANMF per frame
// with its delay and the still's VP8L), or the PNG stills into one APNG (acTL, an fcTL per frame with its delay); the
// GIF's palette from one frame in eight, then every frame with its delay, the writer closed even on a failure; the
// WebP's weight estimated from a few frames.
import { describe, expect, test } from 'vitest';
import type { Frame } from '@slopesque/draw';
import { riffChunks, stillPng, stillWebp } from '../test/anim';
import { encodeApng, encodeGif, encodeWebp, estimateWebp, gifSamples, type FrameRendering } from './encode';
import type { GifWriter } from './gif';

const frames = (n: number): Frame[] => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, ms: 100 + 10 * i }));

function rendering(n: number) {
  const asked: string[] = [];
  const r: FrameRendering = {
    frames: frames(n),
    picture: (id, type) =>
      type === 'image/webp'
        ? (asked.push(`webp:${id}`), Promise.resolve(new Blob([stillWebp(6, 4)], { type })))
        : (asked.push(`png:${id}`), Promise.resolve(new Blob([stillPng(6, 4)], { type }))),
    pixels: id => {
      asked.push(`px:${id}`);
      return Promise.resolve({ data: new Uint8ClampedArray(4), width: 1, height: 1, colorSpace: 'srgb' });
    },
  };
  return { r, asked };
}

const u24 = (d: Uint8Array, o: number) => d[o]! | (d[o + 1]! << 8) | (d[o + 2]! << 16);

describe('the animated WebP', () => {
  test('each frame rendered once, then muxed: it parses back with its frames and delays', async () => {
    const { r, asked } = rendering(3);
    const progress: number[] = [];
    const blob = await encodeWebp(r, p => progress.push(p));
    expect(asked).toEqual(['webp:f0', 'webp:f1', 'webp:f2']);
    expect(progress).toEqual([1 / 3, 2 / 3, 1]);
    expect(blob.type).toBe('image/webp');
    const chunks = riffChunks(new Uint8Array(await blob.arrayBuffer()));
    expect(chunks.map(c => c.tag)).toEqual(['VP8X', 'ANIM', 'ANMF', 'ANMF', 'ANMF']);
    const vp8x = chunks[0]!.data;
    expect(vp8x[0]! & 0x02).toBe(0x02); // the animation flag
    expect([u24(vp8x, 4) + 1, u24(vp8x, 7) + 1]).toEqual([6, 4]);
    expect(chunks[1]!.data[4] | (chunks[1]!.data[5]! << 8)).toBe(0); // loops forever
    const anmf = chunks.slice(2).map(c => c.data);
    expect(anmf.map(d => u24(d, 12))).toEqual([100, 110, 120]);
    expect(anmf.map(d => [u24(d, 6) + 1, u24(d, 9) + 1])).toEqual([
      [6, 4],
      [6, 4],
      [6, 4],
    ]);
    expect(String.fromCharCode(...anmf[0]!.subarray(16, 20))).toBe('VP8L');
  });

  test('its weight is estimated from six frames spread over the timeline', async () => {
    const { r, asked } = rendering(40);
    const bytes = await estimateWebp(r);
    expect(asked).toEqual(['webp:f0', 'webp:f6', 'webp:f13', 'webp:f20', 'webp:f26', 'webp:f33']);
    const real = await encodeWebp(r);
    expect(Math.abs(bytes - real.size)).toBeLessThanOrEqual(40);
  });
});

describe('the APNG', () => {
  test('each frame rendered once as a PNG, then muxed: acTL, an fcTL per frame with its delay, looping forever', async () => {
    const { r, asked } = rendering(3);
    const progress: number[] = [];
    const blob = await encodeApng(r, p => progress.push(p));
    expect(asked).toEqual(['png:f0', 'png:f1', 'png:f2']);
    expect(progress).toEqual([1 / 3, 2 / 3, 1]);
    const b = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(b.buffer);
    const tags: string[] = [];
    const delays: number[] = [];
    for (let o = 8; o < b.length; o += 12 + view.getUint32(o)) {
      const tag = String.fromCharCode(...b.subarray(o + 4, o + 8));
      tags.push(tag);
      if (tag === 'acTL') expect([view.getUint32(o + 8), view.getUint32(o + 12)]).toEqual([3, 0]);
      if (tag === 'fcTL') delays.push(view.getUint16(o + 8 + 20) / view.getUint16(o + 8 + 22));
    }
    expect(tags).toEqual(['IHDR', 'acTL', 'fcTL', 'IDAT', 'fcTL', 'fdAT', 'fcTL', 'fdAT', 'IEND']);
    expect(delays).toEqual([0.1, 0.11, 0.12]);
  });
});

describe('the GIF', () => {
  function writer(fail = false) {
    const calls: string[] = [];
    let closed = false;
    const gif: GifWriter = {
      sample: () => (calls.push('sample'), Promise.resolve()),
      frame: (_img, ms) => (calls.push(`frame ${ms}`), fail ? Promise.reject(new Error('full')) : Promise.resolve()),
      finish: () => (calls.push('finish'), Promise.resolve(new Uint8Array([0x47, 0x49, 0x46]))),
      close: () => void (closed = true),
    };
    return { gif, calls, closed: () => closed };
  }

  test('the palette from one frame in eight, then every frame with its delay, then the file', async () => {
    const { r, asked } = rendering(17);
    const w = writer();
    const progress: number[] = [];
    const blob = await encodeGif(r, w.gif, p => progress.push(p));
    expect(gifSamples(r.frames).map(f => f.id)).toEqual(['f0', 'f8', 'f16']);
    // the middle of an evolution's passage sampled too (its colours, passing by)
    expect(gifSamples(r.frames, ['f5', 'f8']).map(f => f.id)).toEqual(['f0', 'f5', 'f8', 'f16']);
    expect(asked.slice(0, 4)).toEqual(['px:f0', 'px:f8', 'px:f16', 'px:f0']);
    expect(w.calls.filter(c => c === 'sample')).toHaveLength(3);
    expect(w.calls.slice(3, 6)).toEqual(['frame 100', 'frame 110', 'frame 120']);
    expect(w.calls.at(-1)).toBe('finish');
    expect(progress).toHaveLength(20);
    expect(progress.at(-1)).toBe(1);
    expect(blob.type).toBe('image/gif');
    expect(w.closed()).toBe(true);
  });

  test('a writer that fails is closed all the same', async () => {
    const w = writer(true);
    await expect(encodeGif(rendering(2).r, w.gif)).rejects.toThrow('full');
    expect(w.closed()).toBe(true);
  });
});
