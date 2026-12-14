// The MP3 encoder for real (LAME's vendored `.wasm`, run by Node's WebAssembly): its frames read back — MPEG-1 layer
// III, 44.1 kHz, the bit rate and the channels of each quality — and the duration they make.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, test } from 'vitest';
import { channelsFor, encodeMp3, SOUND_RATE } from './mp3';

const wasm = readFileSync(new URL('./lame/mp3.wasm', import.meta.url));
const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

/** The MPEG-1 layer III frames of a file: their bit rate (kb/s), sample rate and channels. */
function frames(mp3: Uint8Array) {
  const out: { kbps: number; rate: number; mono: boolean }[] = [];
  for (let i = 0; i + 4 <= mp3.length;) {
    const [a, b, c, d] = [mp3[i]!, mp3[i + 1]!, mp3[i + 2]!, mp3[i + 3]!];
    if (a !== 0xff || (b & 0xfe) !== 0xfa) throw new Error(`no frame at ${i}`);
    const kbps = KBPS[c >> 4]!;
    const rate = [44_100, 48_000, 32_000][(c >> 2) & 3]!;
    const padding = (c >> 1) & 1;
    out.push({ kbps, rate, mono: d >> 6 === 3 });
    i += Math.floor((144_000 * kbps) / rate) + padding;
  }
  return out;
}

const tone = (seconds: number, hz: number) =>
  Float32Array.from({ length: seconds * SOUND_RATE }, (_, i) => 0.4 * Math.sin((2 * Math.PI * hz * i) / SOUND_RATE));

describe('the MP3 encoder', () => {
  test('« normale »: 96 kb/s stereo at 44.1 kHz, its duration kept', async () => {
    const progress: number[] = [];
    const mp3 = await encodeMp3(wasm, [tone(3, 440), tone(3, 660)], 'normal', d => progress.push(d));
    const f = frames(mp3);
    expect(f.every(x => x.kbps === 96 && x.rate === SOUND_RATE && !x.mono)).toBe(true);
    // 1152 samples a frame; LAME adds its delay and padding (< 3 frames)
    expect((f.length * 1152) / SOUND_RATE).toBeGreaterThanOrEqual(3);
    expect((f.length * 1152) / SOUND_RATE).toBeLessThan(3.1);
    expect(mp3.length).toBeCloseTo((3 * 96_000) / 8, -3);
    expect(progress.at(-1)).toBe(1);
    expect(progress).toEqual([...progress].sort((x, y) => x - y));
  });

  test('« légère »: 64 kb/s mono, the two channels mixed', async () => {
    const f = frames(await encodeMp3(wasm, [tone(1, 440), tone(1, 440)], 'light'));
    expect(f.every(x => x.kbps === 64 && x.mono)).toBe(true);
  });

  test('a mono file stays mono', async () => {
    expect(frames(await encodeMp3(wasm, [tone(1, 300)], 'normal')).every(x => x.mono)).toBe(true);
  });

  test('nothing to encode: an error', async () => {
    await expect(encodeMp3(wasm, [new Float32Array(0)], 'normal')).rejects.toThrow('Aucun échantillon');
  });

  test('the channels each quality keeps', () => {
    const [l, r, extra] = [Float32Array.of(1, 0), Float32Array.of(0, 1), Float32Array.of(9, 9)];
    expect(channelsFor([l, r, extra], 'normal')).toEqual([l, r]);
    expect(channelsFor([l, r], 'light')).toEqual([Float32Array.of(0.5, 0.5)]);
    expect(channelsFor([l], 'light')).toEqual([l]);
  });

  test('the vendored .wasm is the one its wrapper expects (the same as its package’s)', () => {
    const require = createRequire(import.meta.url);
    const packaged = readFileSync(require.resolve('wasm-media-encoders/wasm/mp3'));
    const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
    expect(sha(wasm)).toBe(sha(packaged));
  });
});
