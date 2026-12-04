// The page's side of the decoding worker (decode.worker.ts): one worker per file read, ended with its answer. A
// browser without `ImageDecoder` (or a file it refuses) gets `DecodeError`; the frames' source cache then keeps the
// file's first picture only (createImageBitmap), the imports take the file as a still picture.
import { sniffFile } from '../../../../lib/image-file';
import type { DecodedInfo, DecodeFailure, DecodeRequest, DecodeResponse } from './decode-protocol';

export type { DecodedInfo } from './decode-protocol';

export class DecodeError extends Error {
  constructor(readonly failure: DecodeFailure) {
    super(`decode: ${failure}`);
    this.name = 'DecodeError';
  }
}

/** The pictures decoded: the file's figures, and each picture asked for by its index. */
export interface DecodedFrames {
  info: DecodedInfo;
  frames: Map<number, ImageBitmap>;
}

/** What decodes animations (the worker; a test gives its own). */
export interface FrameDecoder {
  /** The file's figures (its pictures read for their delays, none kept). */
  probe(blob: Blob, type: string): Promise<DecodedInfo>;
  /** The pictures `indices` at `size`. */
  frames(blob: Blob, type: string, size: { w: number; h: number }, indices: readonly number[]): Promise<DecodedFrames>;
}

const TYPES: Record<string, string> = { gif: 'image/gif', webp: 'image/webp', png: 'image/png' };

/** The type an animated file is decoded as (null: not an animation the editor reads). */
export async function animatedType(blob: Blob): Promise<string | null> {
  const s = await sniffFile(blob);
  return s && !('refused' in s) && s.animated ? (TYPES[s.format] ?? null) : null;
}

let next = 0;

function ask(r: Omit<DecodeRequest, 'id'>): Promise<Extract<DecodeResponse, { ok: true }>> {
  if (typeof Worker === 'undefined') return Promise.reject(new DecodeError('unsupported'));
  const worker = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' });
  const id = ++next;
  return new Promise<Extract<DecodeResponse, { ok: true }>>((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<DecodeResponse>) => {
      if (e.data.id !== id) return;
      if (e.data.ok) resolve(e.data);
      else reject(new DecodeError(e.data.error));
    };
    worker.onerror = () => reject(new DecodeError('unsupported'));
    worker.postMessage({ ...r, id } satisfies DecodeRequest);
  }).finally(() => worker.terminate());
}

export const workerDecoder: FrameDecoder = {
  probe: async (blob, type) => (await ask({ blob, type, size: null, indices: null })).info,
  frames: async (blob, type, size, indices) => {
    const r = await ask({ blob, type, size, indices });
    return { info: r.info, frames: new Map(r.indices.map((index, k) => [index, r.frames[k]!])) };
  },
};
