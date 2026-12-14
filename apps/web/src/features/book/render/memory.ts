// The render cache in memory (spec T-150): the pictures last used, by key, within a budget of bytes (the oldest
// forgotten first); the device's copy (`render-cache/` of the book) is the store's.

/** What the panel keeps of a book's pictures (encoded: a 2048 px page in WebP is about 350 KB). */
export const MEMORY_BUDGET = 96 * 1024 * 1024;

export class MemoryRenders {
  private readonly pictures = new Map<string, Blob>();
  private bytes = 0;

  constructor(private readonly budget = MEMORY_BUDGET) {}

  get(key: string): Blob | null {
    const b = this.pictures.get(key);
    if (!b) return null;
    // the last used goes to the end: forgotten last
    this.pictures.delete(key);
    this.pictures.set(key, b);
    return b;
  }

  put(key: string, blob: Blob): void {
    const was = this.pictures.get(key);
    if (was) this.bytes -= was.size;
    this.pictures.delete(key);
    this.pictures.set(key, blob);
    this.bytes += blob.size;
    for (const [k, b] of this.pictures) {
      if (this.bytes <= this.budget || k === key) break;
      this.pictures.delete(k);
      this.bytes -= b.size;
    }
  }

  get size(): number {
    return this.bytes;
  }

  clear(): void {
    this.pictures.clear();
    this.bytes = 0;
  }
}
