// The GIF worker (design.md § 9 « Encoder », animation.md § 1.3): gifenc (MIT, pure JS — no WebAssembly, the
// extension's CSP) in a file of the bundle, loaded only when a GIF is asked for. One palette for the whole animation,
// computed on sample frames (one in eight: no flicker from frame to frame, half the work), 256 colours with a 1-bit
// alpha; every frame mapped to it — dithered (Floyd–Steinberg, dither.ts: the default) or to the nearest colour
// (gifenc) — and written whole with `dispose: 2` (back to the background: a transparent animation leaves no trail),
// looping forever.
import { applyPalette, GIFEncoder, quantize, type GifPalette } from 'gifenc';
import { ditherer, type Ditherer } from './dither';
import type { GifRequest, GifResponse } from './gif-protocol';

/** The samples' pixels kept at most (a palette needs no more). */
const SAMPLE_PIXELS = 1 << 20;

const samples: Uint8ClampedArray[] = [];
let gif = GIFEncoder();
let palette: GifPalette | null = null;
let dithering: Ditherer | null = null;
let transparent = -1;
let first = true;

/** One palette from the samples' pixels (each sample thinned to its share of the budget). */
function makePalette(): GifPalette {
  const per = Math.max(1, Math.floor(SAMPLE_PIXELS / Math.max(1, samples.length)));
  const parts = samples.map(s => {
    const n = s.length / 4;
    const step = Math.max(1, Math.floor(n / per));
    const out = new Uint8ClampedArray(Math.ceil(n / step) * 4);
    for (let i = 0, o = 0; i < n; i += step, o += 4) out.set(s.subarray(i * 4, i * 4 + 4), o);
    return out;
  });
  const all = new Uint8ClampedArray(parts.reduce((t, p) => t + p.length, 0));
  parts.reduce((o, p) => (all.set(p, o), o + p.length), 0);
  const p = quantize(all, 256, { format: 'rgba4444', oneBitAlpha: true });
  transparent = p.findIndex(c => c[3] === 0);
  return p;
}

function handle(r: GifRequest): Uint8Array | null {
  if (r.kind === 'sample') {
    samples.push(r.data);
    return null;
  }
  if (r.kind === 'frame') {
    palette ??= makePalette();
    const index = r.dither
      ? (dithering ??= ditherer(palette))(r.data, r.w, r.h)
      : applyPalette(r.data, palette, 'rgba4444');
    gif.writeFrame(index, r.w, r.h, {
      palette: first ? palette : undefined,
      delay: r.ms,
      repeat: 0,
      dispose: 2,
      transparent: transparent >= 0,
      transparentIndex: Math.max(0, transparent),
    });
    first = false;
    return null;
  }
  gif.finish();
  const bytes = gif.bytes();
  gif = GIFEncoder();
  samples.length = 0;
  palette = null;
  dithering = null;
  first = true;
  return bytes;
}

self.onmessage = (e: MessageEvent<GifRequest>) => {
  let reply: GifResponse;
  try {
    reply = { id: e.data.id, ok: true, bytes: handle(e.data) };
  } catch {
    reply = { id: e.data.id, ok: false };
  }
  self.postMessage(reply, { transfer: reply.ok && reply.bytes ? [reply.bytes.buffer] : [] });
};
