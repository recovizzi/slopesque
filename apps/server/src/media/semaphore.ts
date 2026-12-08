// At most so many tasks at once, the others waiting their turn in order: the pictures' conversions (MediaService.store),
// whose decoding holds the event loop (an APNG's frames composed in JavaScript, a HEIC in WebAssembly, a BMP) and much
// memory (an animation's raw pixels), are queued rather than all run together.

export class Semaphore {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(readonly size: number) {}

  /** The task, run once a place is free; its place handed to the next one waiting when it ends (even by a failure). */
  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.size) this.active++;
    else await new Promise<void>(go => this.waiting.push(go)); // its place is handed over, the count unchanged
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }

  /** The tasks running and waiting (for the tests and the log). */
  get load() {
    return { running: this.active, waiting: this.waiting.length };
  }
}
