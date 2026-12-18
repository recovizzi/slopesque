// The rich layers' pictures, one at a time (spec T-155, D-13): a job waits its turn in one queue, the stage
// (RasterStage) renders it — the text as it is read (BookDocView), at the box's size, its fonts and pictures ready —,
// measures its fitting, and makes its picture; the next job then. A small store the stage follows; the jobs' answers
// are promises.
import type { BookDoc, DocPicture } from '@slopesque/shared';
import type { BookLook, BoxGeometry } from '../../richtext';
import type { FontSource } from './serialize';

export interface RasterJob {
  doc: BookDoc;
  pictures: Readonly<Record<string, DocPicture | null>>;
  look: BookLook;
  box: BoxGeometry;
  /** The fitting on: the scale measured (else 1). */
  fit: boolean;
  /** The faces the text may be drawn in (bundled and the book's own). */
  fonts: readonly FontSource[];
  /** Loads the fonts the text names, before it is measured. */
  ready: () => Promise<void>;
}

export interface RasterResult {
  blob: Blob;
  /** The fitting's scale the picture was made at. */
  scale: number;
}

interface Waiting {
  job: RasterJob;
  done: (r: RasterResult) => void;
  failed: (e: unknown) => void;
}

/** The queue: the jobs in order, the one shown on the stage first. */
export class RasterQueue {
  private readonly waiting: Waiting[] = [];
  private readonly listeners = new Set<() => void>();
  private stages = 0;

  /** The job on the stage (null: none). */
  current(): Waiting | null {
    return this.waiting[0] ?? null;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  private told() {
    for (const l of this.listeners) l();
  }

  /** The job's picture, once its turn came and it was made. */
  run(job: RasterJob): Promise<RasterResult> {
    return new Promise((done, failed) => {
      this.waiting.push({ job, done, failed });
      if (this.waiting.length === 1) this.told();
    });
  }

  /** A stage serves the queue until the function returned is called. When the last stage goes and none comes back at
   *  once (a remount, as StrictMode does), every job, the one on the stage included, is rejected: none waits for a
   *  stage that is gone. */
  attach(): () => void {
    this.stages++;
    return () => {
      this.stages--;
      queueMicrotask(() => {
        if (this.stages === 0) this.cancelAll(new Error('stage closed'));
      });
    };
  }

  private cancelAll(reason: unknown) {
    const all = this.waiting.splice(0);
    for (const w of all) w.failed(reason);
    if (all.length) this.told();
  }

  /** The job on the stage answered: the next one comes on. */
  finish(w: Waiting, r: { ok: true; value: RasterResult } | { ok: false; error: unknown }) {
    if (this.waiting[0] !== w) return;
    this.waiting.shift();
    if (r.ok) w.done(r.value);
    else w.failed(r.error);
    this.told();
  }
}

/** The app's one queue (a stage mounted by the studio serves it). */
export const rasterQueue = new RasterQueue();
