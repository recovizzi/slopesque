// The one queue of page renders (spec T-155, M0 « toujours page par page »): one render at a time, the most urgent
// first (the spread shown before the rest, the thumbnails last), a render asked again before it started done once for
// every asker at its most urgent priority, a render no one waits for any more dropped before it starts. When the
// queue empties, `idle` is told (the renderer's caches released: nothing is held between two batches).

/** The order of the work: lower first. */
export const PRIORITY = { shown: 0, edited: 1, near: 2, far: 3, thumb: 4 } as const;
export type Priority = (typeof PRIORITY)[keyof typeof PRIORITY];

/** A render dropped before it started (no one waits for it any more, or the queue was closed). */
export class Dropped extends Error {
  constructor() {
    super('render dropped');
    this.name = 'Dropped';
  }
}

interface Job {
  id: string;
  priority: number;
  order: number;
  run: () => Promise<Blob>;
  waiting: { resolve(b: Blob): void; reject(e: unknown): void }[];
}

export class RenderQueue {
  private readonly jobs = new Map<string, Job>();
  private running: string | null = null;
  private order = 0;
  private closed = false;

  constructor(private readonly idle: () => void = () => {}) {}

  /** The picture `run` makes, rendered when its turn comes; the same `id` waiting already: one render for both (the
   *  latest `run`, the more urgent priority). */
  add(id: string, priority: number, run: () => Promise<Blob>): Promise<Blob> {
    if (this.closed) return Promise.reject(new Dropped());
    return new Promise<Blob>((resolve, reject) => {
      const was = this.jobs.get(id);
      if (was) {
        was.run = run;
        was.priority = Math.min(was.priority, priority);
        was.waiting.push({ resolve, reject });
      } else this.jobs.set(id, { id, priority, order: this.order++, run, waiting: [{ resolve, reject }] });
      queueMicrotask(() => this.pump());
    });
  }

  /** A waiting render made more urgent (the spread shown changed). */
  hurry(id: string, priority: number): void {
    const job = this.jobs.get(id);
    if (job) job.priority = Math.min(job.priority, priority);
  }

  /** A waiting render dropped (its page changed again, or no one wants it). */
  drop(id: string): void {
    const job = this.jobs.get(id);
    if (!job) return;
    this.jobs.delete(id);
    for (const w of job.waiting) w.reject(new Dropped());
  }

  /** Renders waiting or running. */
  get size(): number {
    return this.jobs.size + (this.running ? 1 : 0);
  }

  /** Every waiting render dropped, nothing more taken. */
  close(): void {
    this.closed = true;
    for (const id of [...this.jobs.keys()]) this.drop(id);
  }

  private next(): Job | null {
    let best: Job | null = null;
    for (const j of this.jobs.values())
      if (!best || j.priority < best.priority || (j.priority === best.priority && j.order < best.order)) best = j;
    return best;
  }

  private pump(): void {
    if (this.running) return;
    const job = this.next();
    if (!job) {
      this.idle();
      return;
    }
    this.jobs.delete(job.id);
    this.running = job.id;
    void job
      .run()
      .then(
        b => job.waiting.forEach(w => w.resolve(b)),
        (e: unknown) => job.waiting.forEach(w => w.reject(e)),
      )
      .finally(() => {
        this.running = null;
        this.pump();
      });
  }
}
