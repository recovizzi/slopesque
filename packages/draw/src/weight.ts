// What a project weighs (spec « Projets sur l'appareil »: 40 MB): its document's JSON plus the blobs it references —
// the assets of the document, each one by its blob's size, or by the size the asset notes when the blob is not at hand.
// ONE measure, for the editor (the weight an import or a mix would give, refused before it enters the project) and
// for the storage (a save): it is what the profile's `limits.projectBytes` is compared with. A baked mix (and a freeze,
// a flattening) is estimated before it is rendered whole (`estimateWeight`), from a few pictures rendered first.
import type { Refusal } from './ops/common.js';
import type { EditorProfile } from './profile.js';
import type { BlobId, DrawDocument, Id } from './types.js';

/** The groups of a render job (mix/bake.ts): the frames each picture covers. */
export interface WeightJob {
  groups: readonly { frames: readonly Id[] }[];
}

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

/** The pictures of a render job (mix/bake.ts) to render first, to estimate its weight: the first, the middle and
 *  the last group (fewer when there are fewer), by index. */
export function weightSamples(job: WeightJob): number[] {
  const n = job.groups.length;
  return [...new Set([0, Math.floor((n - 1) / 2), n - 1])].filter(i => i >= 0 && i < n);
}

/** What a baked mix, a freeze or a flattening would weigh, said by its confirmation before it is rendered whole
 *  (design.md § 8: « 24 images, ≈ 6,2 Mo »): `pictures` to render, the `frames` they cover, the bytes they add (the
 *  mean of the samples rendered first, times the pictures), the project's weight with them (`total`), and the
 *  refusal past the profile's weight (« Ce projet dépasse 40 Mo. »), said before the rest is rendered. The exact
 *  weight is checked again once everything is rendered, before it enters the project. */
export interface WeightEstimate {
  pictures: number;
  frames: number;
  bytes: number;
  total: number;
  refusal: Refusal | null;
}

/** The estimate of a render job on the document `doc` (the whole project: `projectBytes`), from the bytes of the
 *  samples rendered first (`weightSamples`). The sources it replaces are still counted: an estimate on the safe
 *  side. */
export function estimateWeight(
  doc: DrawDocument,
  job: WeightJob,
  samples: readonly number[],
  profile: EditorProfile,
  ...blobs: readonly BlobSizes[]
): WeightEstimate {
  const pictures = job.groups.length;
  const frames = job.groups.reduce((n, g) => n + Math.max(1, g.frames.length), 0);
  const mean = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 0;
  const bytes = Math.round(mean * pictures);
  const total = projectBytes(doc, ...blobs) + bytes;
  const limit = profile.limits.projectBytes;
  return { pictures, frames, bytes, total, refusal: total > limit ? { kind: 'bytes', limit, count: total } : null };
}
