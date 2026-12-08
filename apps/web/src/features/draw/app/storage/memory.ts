// Dessin's projects in memory only (rule 5, « Repli »): when IndexedDB is missing or refuses to open (a private window
// of Firefox), the same rules as on the device, kept per scope while the panel lives — said on the home and in the
// editor (MEMORY_ONLY): « télécharge ton dessin pour le garder ». Its kept undo steps as on the device: encoded at each
// save, read back at each opening.
import { newId, type BlobId, type DrawDocument, type KeptStep } from '@slopesque/draw';
import { MAX_PROJECTS, StorageError, byOpening, expired, type ProjectMeta } from './rules';
import { contentOf, newMeta, opened, type NewProject, type ProjectStore, type Work } from './store';

interface Kept {
  meta: ProjectMeta;
  doc: DrawDocument;
  blobs: Map<BlobId, Blob>;
  /** Its kept undo steps, the newest first. */
  steps: KeptStep[];
  thumb: Blob | null;
  /** The save the preview shows (its `savedAt`; 0: none). */
  thumbAt: number;
}

/** Each scope's projects, for the panel's life. */
const scopes = new Map<string, Map<string, Kept>>();

export class MemoryProjects implements ProjectStore {
  readonly kind = 'memory';
  private readonly all: Map<string, Kept>;
  constructor(scope: string) {
    const kept = scopes.get(scope) ?? new Map<string, Kept>();
    scopes.set(scope, kept);
    this.all = kept;
  }

  private get(id: string) {
    const k = this.all.get(id);
    if (!k) throw new StorageError('gone');
    return k;
  }

  list() {
    const fresh = (k: Kept) => k.thumb !== null && k.thumbAt >= k.meta.savedAt;
    return Promise.resolve(
      byOpening([...this.all.values()].map(k => ({ ...k.meta, thumb: k.thumb, fresh: fresh(k) }))),
    );
  }

  create({ name, doc, blobs }: NewProject) {
    return attempt(() => {
      if (this.all.size >= MAX_PROJECTS) throw new StorageError('full');
      const c = contentOf({ doc, blobs, past: [] });
      const meta = newMeta(newId(), name, Date.now(), c);
      this.all.set(meta.id, { meta, doc: c.doc, blobs: c.blobs, steps: [], thumb: null, thumbAt: 0 });
      return meta;
    });
  }

  open(id: string) {
    return attempt(() => {
      const k = this.get(id);
      k.meta = { ...k.meta, openedAt: Date.now() };
      return opened(k.meta, k.doc, new Map(k.blobs), k.steps);
    });
  }

  save(id: string, work: Work) {
    return attempt(() => {
      const k = this.get(id);
      const c = contentOf(work, blobId => k.blobs.has(blobId));
      k.meta = { ...k.meta, savedAt: Date.now(), bytes: c.bytes, layers: c.layers, animated: c.animated };
      k.doc = c.doc;
      k.steps = c.steps;
      k.blobs = new Map([...k.blobs, ...c.blobs].filter(([b]) => c.referenced.has(b)));
      return k.meta;
    });
  }

  preview(id: string, picture: Blob) {
    return attempt(() => {
      const k = this.get(id);
      k.thumb = picture;
      k.thumbAt = k.meta.savedAt;
    });
  }

  rename(id: string, name: string) {
    return attempt(() => {
      const k = this.get(id);
      k.meta = { ...k.meta, name };
    });
  }

  duplicate(id: string, name: string) {
    return attempt(() => {
      if (this.all.size >= MAX_PROJECTS) throw new StorageError('full');
      const k = this.get(id);
      const now = Date.now();
      const meta = { ...k.meta, id: newId(), name, createdAt: now, openedAt: now, savedAt: now };
      const thumbAt = k.thumbAt >= k.meta.savedAt ? now : 0; // a fresh preview stays fresh
      this.all.set(meta.id, { ...k, meta, blobs: new Map(k.blobs), thumbAt });
      return meta;
    });
  }

  remove(id: string) {
    this.all.delete(id);
    return Promise.resolve();
  }

  sweep(now: number) {
    const old = [...this.all.values()].filter(k => expired(k.meta, now));
    for (const k of old) this.all.delete(k.meta.id);
    return Promise.resolve(old.length);
  }

  close() {}
}

/** A synchronous step as a promise: its refusal a rejection. */
function attempt<T>(f: () => T): Promise<T> {
  try {
    return Promise.resolve(f());
  } catch (e) {
    return Promise.reject(e instanceof Error ? e : new Error(String(e)));
  }
}
