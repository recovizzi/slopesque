// A picture the editor made (a mixed or pixelised layer) as a document asset: its id the
// SHA-256 of its bytes (lib/blob-id.ts, as the app's imports), its type, pixels and bytes, and its blob for the store
// (given with the operation that uses it: `apply` or `settle`, one `set`, the host's `onChange` gets both together).
import type { RenderedAsset } from '@slopesque/draw';
import { blobId } from '../../../lib/blob-id';
import type { RenderedPicture } from './engine/render-types';
import type { DrawBlobs } from './types';

export async function pictureAsset(p: RenderedPicture): Promise<{ asset: RenderedAsset; blobs: DrawBlobs }> {
  const id = await blobId(p.blob);
  return {
    asset: { id, meta: { mime: p.blob.type || 'image/png', w: p.w, h: p.h, bytes: p.blob.size } },
    blobs: new Map([[id, p.blob]]),
  };
}
