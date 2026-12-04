// What Dessin's projects are kept in (design.md § 11): one interface, two stores — on the device (IndexedDB, one
// database per server and account: device.ts) or in memory only, when IndexedDB is missing or refused (a private
// window of Firefox: memory.ts, said on the home and in the editor). The content of a save, measured the same way by
// both: the document as it is (its JSON is the truth), only the blobs it references, its weight against the 40 MB.
import { parseDocument, type BlobId, type DrawDocument } from '@slopesque/draw';
import type { DrawBlobs } from '../../editor';
import { MAX_PROJECT_BYTES, StorageError, type ProjectMeta, type ProjectSummary } from './rules';

export interface NewProject {
  name: string;
  doc: DrawDocument;
  blobs: DrawBlobs;
}

/** A project opened: its data, its document checked by the model (a refused one does not open, it is kept), its blobs. */
export type OpenedProject =
  | { ok: true; meta: ProjectMeta; doc: DrawDocument; blobs: Map<BlobId, Blob> }
  | { ok: false; meta: ProjectMeta; issues: string[] };

export interface ProjectStore {
  /** `memory`: nothing survives the panel (no IndexedDB). */
  readonly kind: 'device' | 'memory';
  /** Every project, the most recently opened first. */
  list(): Promise<ProjectSummary[]>;
  /** A new project, opened now; refused past 10 (`full`: the home asks to delete one first) or 40 MB. */
  create(p: NewProject): Promise<ProjectMeta>;
  /** Its document and blobs, its opening noted (the 30 days start again). */
  open(id: string): Promise<OpenedProject>;
  /** One save: the document, the new blobs, the ones no longer referenced deleted, its thumbnail (undefined: the one
   *  kept). Refused past 40 MB (`too-big`), on a full device (`quota`); the project deleted meanwhile: `gone`. */
  save(id: string, doc: DrawDocument, blobs: DrawBlobs, thumb?: Blob | null): Promise<ProjectMeta>;
  rename(id: string, name: string): Promise<void>;
  /** A copy named `name` (its blobs copied: a blob belongs to one project), opened now; refused past 10. */
  duplicate(id: string, name: string): Promise<ProjectMeta>;
  remove(id: string): Promise<void>;
  /** The projects past their 30 days at `now`, deleted with their blobs; how many. */
  sweep(now: number): Promise<number>;
  /** The space taken on the device (bytes), null when unknown. */
  usage(): Promise<number | null>;
  close(): void;
}

const encoder = new TextEncoder();

/** What a save keeps: the blobs the document references (its assets: those given, the others already kept), and its
 *  weight (the JSON and those blobs). */
export function contentOf(doc: DrawDocument, blobs: DrawBlobs) {
  const kept = new Map<BlobId, Blob>();
  let bytes = encoder.encode(JSON.stringify(doc)).length;
  for (const [id, asset] of Object.entries(doc.assets)) {
    const blob = blobs.get(id);
    if (blob) kept.set(id, blob);
    bytes += blob?.size ?? asset.bytes;
  }
  if (bytes > MAX_PROJECT_BYTES) throw new StorageError('too-big');
  const referenced = new Set(Object.keys(doc.assets));
  return { blobs: kept, referenced, bytes, layers: doc.layers.length, animated: doc.timeline !== null };
}

/** A stored document read back: checked by the model. */
export function opened(meta: ProjectMeta, doc: unknown, blobs: Map<BlobId, Blob>): OpenedProject {
  const r = parseDocument(doc);
  return r.ok ? { ok: true, meta, doc: r.doc, blobs } : { ok: false, meta, issues: r.issues };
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
