// An animated file arriving in a work (spec draw-app « Animation : importer un GIF », design.md § 9): read by the
// decoding worker for its figures (one picture's size, its delays), admitted or reduced (reduction.ts), then an
// animated layer over the file kept as it is — its asset, re-decoded at each opening at the layer's size —, contained
// in the canvas like a picture; in an animated project, re-timed onto its timeline (the model's `addAnimatedLayer`).
// The editor's paste and drop (import.ts) and the app's creation window share these steps.
import {
  addAnimatedLayer,
  containImage,
  type AnimatedSource,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type OpResult,
} from '@slopesque/draw';
import { blobId } from '../../../../lib/blob-id';
import { animatedType, workerDecoder, type DecodedInfo, type FrameDecoder } from './decode';
import type { Admitted } from './reduction';

/** An animated file read: its bytes, its type, its figures. */
export interface ReadAnimation {
  file: Blob;
  type: string;
  info: DecodedInfo;
}

/** The file read as an animation; null when it is not one (a single picture) or the browser can't decode it. */
export async function readAnimation(file: Blob, decoder: FrameDecoder = workerDecoder): Promise<ReadAnimation | null> {
  const type = await animatedType(file);
  if (!type) return null;
  try {
    const info = await decoder.probe(file, type);
    return info.count > 1 && info.w > 0 && info.h > 0 ? { file, type, info } : null;
  } catch {
    return null;
  }
}

/** The model's source of an animated layer: the file as an asset (its id: the SHA-256 of its bytes), what is kept. */
export async function animatedSource(read: ReadAnimation, admitted: Admitted): Promise<AnimatedSource> {
  const { file, type, info } = read;
  const id = await blobId(file);
  return {
    asset: { id, meta: { mime: type, w: info.w, h: info.h, bytes: file.size } },
    count: info.count,
    w: admitted.w,
    h: admitted.h,
    kept: admitted.kept,
  };
}

/** The document with the animated layer on top, centred and as large as the canvas allows (at `rotation`). */
export function placeAnimation(
  doc: DrawDocument,
  src: AnimatedSource,
  rotation: number,
  profile: EditorProfile,
): OpResult<{ id: Id }> {
  const fit = containImage(
    { width: src.w, height: src.h },
    { width: doc.canvas.width, height: doc.canvas.height },
    rotation,
  );
  return addAnimatedLayer(
    doc,
    src,
    { x: fit.x, y: fit.y, rotation: fit.rotation, scaleX: fit.scale, scaleY: fit.scale },
    profile,
  );
}
