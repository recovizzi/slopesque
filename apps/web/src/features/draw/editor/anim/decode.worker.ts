// The decoding worker (design.md § 9 « Décoder », animation.md § 1.2): WebCodecs' `ImageDecoder` reads a GIF, an
// animated WebP or PNG and gives each picture whole (the browser composes them: disposal and blending done), with
// its duration. A file of the bundle (`new Worker(new URL(…), { type: 'module' })`): never a `blob:` worker, the
// extension's CSP is `script-src 'self'`. Every picture is decoded in order (a GIF's pictures build on each other);
// only those asked for are kept, as ImageBitmaps at the size asked, transferred to the page.
import type { DecodeFailure, DecodeRequest, DecodeResponse, DecodedInfo } from './decode-protocol';

async function decode(r: DecodeRequest): Promise<{ info: DecodedInfo; indices: number[]; frames: ImageBitmap[] }> {
  const decoder = new ImageDecoder({ data: await r.blob.arrayBuffer(), type: r.type });
  try {
    await decoder.tracks.ready;
    await decoder.completed;
    const track = decoder.tracks.selectedTrack;
    const count = Math.max(1, track?.frameCount ?? 1);
    const wanted = new Set(r.indices ?? []);
    const delays: number[] = [];
    const indices: number[] = [];
    const frames: ImageBitmap[] = [];
    let w = 0;
    let h = 0;
    for (let i = 0; i < count; i++) {
      const { image } = await decoder.decode({ frameIndex: i, completeFramesOnly: true });
      try {
        w ||= image.displayWidth;
        h ||= image.displayHeight;
        delays.push((image.duration ?? 0) / 1000);
        if (wanted.has(i)) {
          const size = r.size;
          const bitmap = size
            ? await createImageBitmap(image, { resizeWidth: size.w, resizeHeight: size.h, resizeQuality: 'high' })
            : await createImageBitmap(image);
          indices.push(i);
          frames.push(bitmap);
        }
      } finally {
        image.close();
      }
    }
    return { info: { w, h, count, delays }, indices, frames };
  } finally {
    decoder.close();
  }
}

self.onmessage = async (e: MessageEvent<DecodeRequest>) => {
  const r = e.data;
  let reply: DecodeResponse;
  try {
    if (typeof ImageDecoder === 'undefined' || !(await ImageDecoder.isTypeSupported(r.type)))
      throw new Error('unsupported');
    reply = { id: r.id, ok: true, ...(await decode(r)) };
  } catch (err) {
    const error: DecodeFailure = err instanceof Error && err.message === 'unsupported' ? 'unsupported' : 'unreadable';
    reply = { id: r.id, ok: false, error };
  }
  self.postMessage(reply, { transfer: reply.ok ? reply.frames : [] });
};
