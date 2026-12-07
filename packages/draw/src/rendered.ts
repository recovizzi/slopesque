// A picture the editor rendered and stored (a mix, a bake, a flattened frame, an imported animation): the model says
// what to render, the editor renders it and hands the pictures back as these.
import type { Asset, BlobId, DrawDocument } from './types.js';

/** A rendered picture: its blob and what the document keeps of it. */
export interface RenderedAsset {
  id: BlobId;
  meta: Asset;
}

/** The document's assets with the pictures'. */
export const withPictures = (doc: DrawDocument, pictures: readonly RenderedAsset[]): DrawDocument => ({
  ...doc,
  assets: { ...doc.assets, ...Object.fromEntries(pictures.map(p => [p.id, p.meta])) },
});
