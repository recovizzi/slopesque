// What Dessin's projects are kept in (design.md § 11): one interface, two stores — on the device (IndexedDB, one
// database per server and account: device.ts) or in memory only, when IndexedDB is missing or refused (a private
// window of Firefox: memory.ts, said on the home and in the editor). The content of a save, measured the same way by
// both: the document as it is (its JSON is the truth) without the assets nothing references any more (`pruneAssets`),
// its kept undo steps (@slopesque/draw kept-history.ts: differences, the oldest dropped to fit), only the blobs the
// document and those steps reference (an asset still referenced by a kept step stays, any other blob is deleted),
// their weight against the 40 MB (the document's: the model's `projectBytes`, the measure the editor refuses an import
// with; the steps fit in what is left).
import {
  keepHistory,
  parseDocument,
  projectBytes,
  pruneAssets,
  referencedBlobs,
  restoreHistory,
  type BlobId,
  type DrawDocument,
  type Snapshot,
} from '@slopesque/draw';
import type { DrawBlobs } from '../../editor';
import { MAX_PROJECT_BYTES, StorageError, type ProjectMeta, type ProjectSummary } from './rules';

export interface NewProject {
  name: string;
  doc: DrawDocument;
  blobs: DrawBlobs;
}

/** What a save keeps: the document, its undo steps to keep (older first: the editor's newest), the blobs of both. */
export interface Work {
  doc: DrawDocument;
  blobs: DrawBlobs;
  past: readonly Snapshot[];
}

/** A project opened: its data, its document checked by the model (a refused one does not open, it is kept), its kept
 *  undo steps (older first; those that can't be read left out), its blobs. */
export type OpenedProject =
  | { ok: true; meta: ProjectMeta; doc: DrawDocument; past: Snapshot[]; blobs: Map<BlobId, Blob> }
  | { ok: false; meta: ProjectMeta; issues: string[] };

export interface ProjectStore {
  /** `memory`: nothing survives the panel (no IndexedDB). */
  readonly kind: 'device' | 'memory';
  /** Every project, the most recently opened first: its meta and its preview only (never its document). */
  list(): Promise<ProjectSummary[]>;
  /** A new project, opened now; refused past 10 (`full`: the home asks to delete one first) or 40 MB. */
  create(p: NewProject): Promise<ProjectMeta>;
  /** Its document and blobs, its opening noted (the 30 days start again). */
  open(id: string): Promise<OpenedProject>;
  /** One save: the document and its kept steps, the new blobs, the ones no longer referenced deleted (its preview kept,
   *  then no longer fresh). Refused past 40 MB for the document (`too-big`; its steps drop first), on a full device
   *  (`quota`); the project deleted meanwhile: `gone`. */
  save(id: string, work: Work): Promise<ProjectMeta>;
  /** Its preview replaced by `picture`, made from its last save (the old one gone with it); `gone` as `save`. */
  preview(id: string, picture: Blob): Promise<void>;
  rename(id: string, name: string): Promise<void>;
  /** A copy named `name` (its blobs copied: a blob belongs to one project), opened now; refused past 10. */
  duplicate(id: string, name: string): Promise<ProjectMeta>;
  remove(id: string): Promise<void>;
  /** The projects past their 30 days at `now`, deleted with their blobs; how many. */
  sweep(now: number): Promise<number>;
  close(): void;
}

/** What a save keeps: the document pruned of its unreferenced assets, the blobs it and its kept steps reference
 *  (those given; the others already kept, `stored`), the steps that fit in the 40 MB with the document, and the
 *  weight of it all (JSON and blobs). */
export function contentOf(w: Work, stored: (id: BlobId) => boolean = () => false) {
  const { blobs } = w;
  const doc = pruneAssets(w.doc);
  const bytes = projectBytes(doc, blobs);
  if (bytes > MAX_PROJECT_BYTES) throw new StorageError('too-big');
  const has = (id: BlobId) => blobs.has(id) || stored(id);
  const kept = keepHistory(doc, w.past, { budget: MAX_PROJECT_BYTES - bytes, has });
  const referenced = new Set([...referencedBlobs(doc), ...kept.blobs]);
  const given = new Map<BlobId, Blob>();
  for (const id of referenced) {
    const blob = blobs.get(id);
    if (blob) given.set(id, blob);
  }
  return {
    doc,
    blobs: given,
    referenced,
    steps: kept.steps,
    bytes: bytes + kept.bytes,
    layers: doc.layers.length,
    animated: doc.timeline !== null,
  };
}

/** A stored document read back: checked by the model, without its unreferenced assets; its kept steps (the newest
 *  first) read back from it. */
export function opened(
  meta: ProjectMeta,
  doc: unknown,
  blobs: Map<BlobId, Blob>,
  steps: readonly unknown[],
): OpenedProject {
  const r = parseDocument(doc);
  if (!r.ok) return { ok: false, meta, issues: r.issues };
  // the steps read back from the document as it was stored (their differences are from it; an evolution saved without
  // reflecting its first step is repaired in each, as in the document), then its unreferenced assets dropped (a
  // project kept before they were); what was repaired is written at the next save
  const past = restoreHistory(r.doc, steps, r.read);
  return { ok: true, meta, doc: pruneAssets(r.doc), past, blobs };
}

/** The meta of a new project (created, opened and saved now). */
export const newMeta = (id: string, name: string, now: number, c: ReturnType<typeof contentOf>): ProjectMeta => ({
  id,
  name,
  createdAt: now,
  openedAt: now,
  savedAt: now,
  bytes: c.bytes,
  layers: c.layers,
  animated: c.animated,
});

/** The first project kept: ask the browser not to evict the storage (no dialog in Chrome or Firefox; best effort). */
export function askPersist() {
  try {
    void navigator.storage?.persist?.().catch(() => false);
  } catch {
    /* not offered: best effort */
  }
}
