// A sound file made ready for a book (spec « Sons d'un livre », F-170, F-171, T-270, T-273): read by the browser
// (`decodeAudioData` of an offline context at 44.1 kHz: decoded and resampled at once), then compressed to MP3 in a
// worker of its own (encode.worker.ts: LAME in WebAssembly, loaded only then), with its progress, cancellable. Nothing
// leaves the panel. A file the browser can't read (an AAC where its codecs are missing, a text renamed `.mp3`) is
// refused with a sentence that says why.
import licenceUrl from './lame/COPYING.txt?url';
import { SOUND_KBPS, SOUND_RATE, type SoundQuality } from './mp3';

export { SOUND_KBPS, SOUND_RATE, type SoundQuality } from './mp3';

/** LAME's licence (LGPL), shipped beside its `.wasm`: what the import window may link to. */
export const ENCODER_LICENCE_URL = licenceUrl;
/** Longer than that, a sound is refused (its decoded samples would not fit the panel's memory). */
export const MAX_SOUND_S = 15 * 60;
/** Above this length a sound is first offered as an ambience (it loops), below as an effect (spec F-170). */
export const AMBIANCE_MIN_S = 20;

/** A sound read by the browser: its channels at 44.1 kHz. */
export interface DecodedSound {
  durationS: number;
  channels: Float32Array[];
}

export type EncodeRequest = { channels: Float32Array[]; quality: SoundQuality };
export type EncodeReply =
  { type: 'progress'; done: number } | { type: 'done'; mp3: Uint8Array } | { type: 'error'; message: string };

/** A sound refused, its message for the person. */
export class SoundRefused extends Error {}

export const UNREADABLE =
  'Ce navigateur ne sait pas lire ce fichier comme un son. Essaie un MP3, un WAV, un OGG ou un FLAC.';
export const TOO_LONG = `Ce son dure plus de ${MAX_SOUND_S / 60} minutes : coupe-le avant de l'importer.`;
export const EMPTY = 'Ce fichier ne contient aucun son.';

/** The kind a sound is first offered as (spec F-170: more than 20 s, an ambience). */
export const guessKind = (durationS: number): 'ambiance' | 'effect' =>
  durationS > AMBIANCE_MIN_S ? 'ambiance' : 'effect';

/** The size of the MP3, estimated before it is made (bytes). */
export const estimateBytes = (durationS: number, quality: SoundQuality): number =>
  Math.round((durationS * SOUND_KBPS[quality] * 1000) / 8);

/** The file read and resampled to 44.1 kHz; refused (`SoundRefused`) when unreadable, silent or too long. */
export async function decodeSound(file: Blob): Promise<DecodedSound> {
  if (typeof OfflineAudioContext === 'undefined') throw new SoundRefused(UNREADABLE);
  const context = new OfflineAudioContext(1, 1, SOUND_RATE);
  let audio: AudioBuffer;
  try {
    audio = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new SoundRefused(UNREADABLE);
  }
  if (!audio.length) throw new SoundRefused(EMPTY);
  if (audio.duration > MAX_SOUND_S) throw new SoundRefused(TOO_LONG);
  const channels = Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, i) =>
    audio.getChannelData(i).slice(),
  );
  return { durationS: audio.duration, channels };
}

export interface EncodeOptions {
  /** The share done, 0 to 1. */
  onProgress?: (done: number) => void;
  /** Aborted: the worker stops, the promise rejects with the signal's reason. */
  signal?: AbortSignal;
}

const consumedSounds = new WeakSet<DecodedSound>();

/** The sound as an MP3 of this quality, made in a worker. Its channels are given away (transferred) to the worker: the
 *  sound is consumed and cannot be encoded again (decode the file again); a call refused before the transfer (aborted,
 *  no worker, its message not sent) leaves it usable. */
export function encodeSound(consumed: DecodedSound, quality: SoundQuality, o: EncodeOptions = {}): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    if (consumedSounds.has(consumed))
      return reject(new Error('encodeSound: this sound was already consumed by a previous call'));
    if (o.signal?.aborted) return reject(o.signal.reason);
    const worker = new Worker(new URL('./encode.worker.ts', import.meta.url), { type: 'module' });
    const end = () => {
      worker.terminate();
      o.signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      end();
      reject(o.signal?.reason);
    };
    o.signal?.addEventListener('abort', abort);
    worker.onmessage = (e: MessageEvent<EncodeReply>) => {
      const m = e.data;
      if (m.type === 'progress') return o.onProgress?.(m.done);
      end();
      if (m.type === 'done') resolve(m.mp3);
      else reject(new Error(`La compression du son a échoué : ${m.message}`));
    };
    worker.onerror = e => {
      end();
      reject(new Error(`La compression du son a échoué : ${e.message}`));
    };
    const request: EncodeRequest = { channels: consumed.channels, quality };
    try {
      worker.postMessage(
        request,
        consumed.channels.map(c => c.buffer),
      );
    } catch (e) {
      // not sent: nothing was transferred, the sound stays usable
      end();
      return reject(e);
    }
    consumedSounds.add(consumed);
  });
}
