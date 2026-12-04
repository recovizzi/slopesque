// Dessin's projects in memory only (rule 5, « Repli »): when IndexedDB is missing or refuses to open (a private window
// of Firefox), the same rules as on the device, kept per scope while the panel lives — said on the home and in the
// editor (MEMORY_ONLY): « télécharge ton dessin pour le garder ».
import { newId, type BlobId, type DrawDocument } from '@slopesque/draw';
import type { DrawBlobs } from '../../editor';
import { MAX_PROJECTS, StorageError, byOpening, expired, type ProjectMeta } from './rules';
import { contentOf, newMeta, opened, type NewProject, type ProjectStore } from './store';

interface Kept {
  meta: ProjectMeta;
  doc: DrawDocument;
  blobs: Map<BlobId, Blob>;
  thumb: Blob | null;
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
    return Promise.resolve(byOpening([...this.all.values()].map(k => ({ ...k.meta, thumb: k.thumb }))));
  }

  create({ name, doc, blobs }: NewProject) {
    return attempt(() => {
      if (this.all.size >= MAX_PROJECTS) throw new StorageError('full');
      const c = contentOf(doc, blobs);
      const meta = newMeta(newId(), name, Date.now(), c);
      this.all.set(meta.id, { meta, doc, blobs: c.blobs, thumb: null });
      return meta;
    });
  }

  open(id: string) {
    return attempt(() => {
      const k = this.get(id);
      k.meta = { ...k.meta, openedAt: Date.now() };
      return opened(k.meta, k.doc, new Map(k.blobs));
    });
  }

  save(id: string, doc: DrawDocument, blobs: DrawBlobs, thumb?: Blob | null) {
    return attempt(() => {
      const k = this.get(id);
      const c = contentOf(doc, blobs);
      k.meta = { ...k.meta, savedAt: Date.now(), bytes: c.bytes, layers: c.layers, animated: c.animated };
      k.doc = doc;
      k.blobs = new Map([...k.blobs, ...c.blobs].filter(([b]) => c.referenced.has(b)));
      if (thumb !== undefined) k.thumb = thumb;
      return k.meta;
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
      this.all.set(meta.id, { ...k, meta, blobs: new Map(k.blobs) });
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

  usage() {
    return Promise.resolve(null);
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
