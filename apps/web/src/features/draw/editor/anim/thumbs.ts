// The frame strip's thumbnails (design.md § 9 « En mémoire », add-draw-app 4.6): each frame rendered once, ≈ 48 px
// high, as a PNG behind an object URL, and again only when what it shows changed — its recipe (frameRecipe: the
// layers visible on it, an animated layer by its cell), whose parts the model shares while they don't change. Asked
// for by the strip's thumbnails that are mounted (`want`), one render at a time, the newest documents first; every
// URL revoked when the project closes (`close`).
import { frameRecipe, type DrawDocument, type Id } from '@slopesque/draw';
import type { DrawRenderer } from '../engine/render-types';
import { stillBox } from '../still';
import type { DrawBlobs } from '../types';

/** A thumbnail's height (CSS px); rendered at twice that for a dense screen. */
const THUMB_HEIGHT = 48;

/** What a frame shows, as identities: the same list means the same picture. */
export function frameSignature(doc: DrawDocument, frame: Id): readonly unknown[] | null {
  const r = frameRecipe(doc, frame);
  if (!r) return null;
  const parts: unknown[] = [doc.canvas];
  for (const s of r.steps) {
    // a composition shows the inner frame the parent's clock picks: its recipe (memoised, stable while it holds)
    parts.push(s.layer, s.kind === 'cell' ? s.base : null, s.kind === 'comp' ? s.inner : null);
    if (s.kind === 'cell') parts.push(...s.stamps.map(x => x.element));
  }
  return parts;
}

const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

interface Thumb {
  url: string;
  sig: readonly unknown[];
}

export class FrameThumbs {
  private readonly made = new Map<Id, Thumb>();
  private readonly queue = new Set<Id>();
  private readonly listeners = new Set<() => void>();
  private running = false;
  /** Bumped by `close`: a render started before is dropped. */
  private generation = 0;

  constructor(
    private readonly renderer: Pick<DrawRenderer, 'still'>,
    /** The document and blobs as they are now (a render waiting in the queue takes the latest). */
    private readonly now: () => { doc: DrawDocument; blobs: DrawBlobs },
    private readonly urls: { create(b: Blob): string; revoke(url: string): void } = {
      create: b => URL.createObjectURL(b),
      revoke: u => URL.revokeObjectURL(u),
    },
  ) {}

  /** The frame's thumbnail URL (the last one made, maybe of an older picture), null before the first. */
  url(frame: Id): string | null {
    return this.made.get(frame)?.url ?? null;
  }

  /** The frame's thumbnail made (again) if what it shows changed. */
  want(frame: Id) {
    const sig = frameSignature(this.now().doc, frame);
    const kept = this.made.get(frame);
    if (!sig || (kept && same(kept.sig, sig))) return;
    this.queue.add(frame);
    void this.pump();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  private async pump(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const gen = this.generation;
      for (let frame = this.next(); frame && gen === this.generation; frame = this.next()) {
        const { doc, blobs } = this.now();
        const sig = frameSignature(doc, frame);
        const kept = this.made.get(frame);
        if (!sig || (kept && same(kept.sig, sig))) continue;
        const box = stillBox(doc);
        const maxSide = Math.max(1, Math.round((2 * THUMB_HEIGHT * Math.max(box.w, box.h)) / box.h));
        let blob: Blob;
        try {
          blob = await this.renderer.still(doc, blobs, { maxSide, type: 'image/png', quality: 1, frame });
        } catch {
          continue; // a frame that can't be drawn keeps its last thumbnail
        }
        if (gen !== this.generation) return;
        if (kept) this.urls.revoke(kept.url);
        this.made.set(frame, { url: this.urls.create(blob), sig });
        for (const l of this.listeners) l();
      }
    } finally {
      this.running = false;
    }
    if (this.queue.size) return this.pump(); // asked for after a close, while a render was ending
  }

  private next(): Id | undefined {
    const first = this.queue.values().next();
    if (first.done) return undefined;
    this.queue.delete(first.value);
    return first.value;
  }

  /** Every URL revoked, the renders waiting dropped: the project is closed (a remount renders again). */
  close() {
    this.generation++;
    this.queue.clear();
    for (const t of this.made.values()) this.urls.revoke(t.url);
    this.made.clear();
    for (const l of this.listeners) l();
  }
}
