// What a project weighs (spec « Projets sur l'appareil »: 40 MB): its document's JSON plus the blobs it references —
// the assets of the document, each one by its blob's size, or by the size the asset notes when the blob is not at hand.
// ONE measure, for the editor (the weight an import or a mix would give, refused before it enters the project) and
// for the storage (a save): it is what the profile's `limits.projectBytes` is compared with.
import type { BlobId, DrawDocument } from './types.js';

const encoder = new TextEncoder();

/** Blobs by id: the editor's map of blobs, a store's, an import's new ones (the first source that has one is used). */
export type BlobSizes = ReadonlyMap<BlobId, { readonly size: number }>;

/** The weight of `doc` with its blobs, in bytes. */
export function projectBytes(doc: DrawDocument, ...blobs: readonly BlobSizes[]): number {
  let bytes = encoder.encode(JSON.stringify(doc)).length;
  for (const [id, asset] of Object.entries(doc.assets)) {
    const blob = blobs.map(b => b.get(id)).find(b => b !== undefined);
    bytes += blob?.size ?? asset.bytes;
  }
  return bytes;
}
