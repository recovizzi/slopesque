// The MP3 encoding itself (spec T-270, F-171): LAME compiled to WebAssembly (`lame/`: the `.wasm`, its LGPL licence and
// where its sources are), driven by the `wasm-media-encoders` wrapper. Constant bit rate at 44.1 kHz: « normale »
// 96 kb/s (the channels kept, stereo at most), « légère » 64 kb/s mono (the channels mixed down). Run by the worker
// (encode.worker.ts); the tests run it as it is.
import { createEncoder } from 'wasm-media-encoders';

export const SOUND_RATE = 44_100;
export type SoundQuality = 'normal' | 'light';
/** The bit rate of each quality, kb/s. */
export const SOUND_KBPS: Readonly<Record<SoundQuality, 96 | 64>> = { normal: 96, light: 64 };
/** Samples encoded between two progress reports (a multiple of an MP3 frame, 1152). */
const CHUNK = 1152 * 64;

/** The channels the quality keeps: at most two; one for « légère » (their mean). */
export function channelsFor(channels: readonly Float32Array[], quality: SoundQuality): Float32Array[] {
  const kept = channels.slice(0, 2);
  if (quality === 'normal' || kept.length < 2) return kept;
  const [l, r] = kept as [Float32Array, Float32Array];
  const mono = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) mono[i] = (l[i]! + r[i]!) / 2;
  return [mono];
}

/** `channels` (44.1 kHz) as an MP3; `progress` gets the share done (0 to 1) after each chunk. */
export async function encodeMp3(
  wasm: ArrayBuffer | Uint8Array,
  channels: readonly Float32Array[],
  quality: SoundQuality,
  progress: (done: number) => void = () => undefined,
): Promise<Uint8Array> {
  const input = channelsFor(channels, quality);
  const length = input[0]?.length ?? 0;
  if (!length) throw new Error('Aucun échantillon à compresser');
  const encoder = await createEncoder('audio/mpeg', wasm);
  encoder.configure({
    channels: input.length === 2 ? 2 : 1,
    sampleRate: SOUND_RATE,
    bitrate: SOUND_KBPS[quality],
    outputSampleRate: SOUND_RATE,
  });
  const parts: Uint8Array[] = [];
  // the encoder's output lives in its memory: each part copied before the next call
  for (let at = 0; at < length; at += CHUNK) {
    parts.push(encoder.encode(input.map(c => c.subarray(at, Math.min(length, at + CHUNK)))).slice());
    progress(Math.min(1, (at + CHUNK) / length));
  }
  parts.push(encoder.finalize().slice());
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
