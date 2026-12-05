// The page's side of the GIF worker (gif.worker.ts): a writer made for one file — a worker of its own, started only
// then (gifenc is loaded with it), ended by `close`; its frames dithered (Floyd–Steinberg, dither.ts) or not. Each call waits for the worker's answer, so one frame's pixels
// at most are on their way.
import type { GifRequest, GifResponse } from './gif-protocol';

/** What writes a GIF (the worker; a test gives its own). */
export interface GifWriter {
  /** A frame to compute the palette from (before any `frame`). */
  sample(img: ImageData): Promise<void>;
  frame(img: ImageData, ms: number): Promise<void>;
  /** The file's bytes. */
  finish(): Promise<Uint8Array>;
  close(): void;
}

type Body = GifRequest extends infer R ? (R extends GifRequest ? Omit<R, 'id'> : never) : never;

export function workerGif(o: { dither: boolean }): GifWriter {
  const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { resolve(b: Uint8Array | null): void; reject(e: Error): void }>();
  let next = 0;
  worker.onmessage = (e: MessageEvent<GifResponse>) => {
    const w = waiting.get(e.data.id);
    waiting.delete(e.data.id);
    if (e.data.ok) w?.resolve(e.data.bytes);
    else w?.reject(new Error('gif: the worker failed'));
  };
  worker.onerror = () => {
    for (const w of waiting.values()) w.reject(new Error('gif: the worker stopped'));
    waiting.clear();
  };
  const send = (body: Body, transfer: Transferable[] = []) =>
    new Promise<Uint8Array | null>((resolve, reject) => {
      const id = ++next;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ ...body, id }, { transfer });
    });
  return {
    sample: async img => void (await send({ kind: 'sample', data: img.data }, [img.data.buffer])),
    frame: async (img, ms) =>
      void (await send({ kind: 'frame', data: img.data, w: img.width, h: img.height, ms, dither: o.dither }, [
        img.data.buffer,
      ])),
    finish: async () => (await send({ kind: 'finish' })) ?? new Uint8Array(),
    close: () => worker.terminate(),
  };
}
