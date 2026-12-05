// A cache of pictures bounded in PIXELS (add-draw-motion design.md § 13: the pictures of the compositions): a read
// makes an entry the most recent; a new entry takes the place of the least recently used ones — but only of those
// not read for `hold` ms: when the whole budget was read lately (a playback going round more pictures than fit), the
// new one is simply not kept, so the pictures that fit stay instead of being chased one by one at each frame. An
// entry larger than the budget is never kept. `evicted` lets an entry go (a canvas released).
export class PixelLru<K, V> {
  private readonly map = new Map<K, { value: V; pixels: number; used: number }>();
  private total = 0;

  constructor(
    readonly budget: number,
    readonly hold: number,
    private readonly evicted: (value: V, key: K) => void = () => {},
    private readonly now: () => number = () => performance.now(),
  ) {}

  get(key: K): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    this.map.delete(key);
    e.used = this.now();
    this.map.set(key, e);
    return e.value;
  }

  /** Keeps `value` if it fits (see the head comment); true when kept. */
  set(key: K, value: V, pixels: number): boolean {
    this.delete(key);
    if (pixels > this.budget) return false;
    const now = this.now();
    for (const [k, old] of this.map) {
      if (this.total + pixels <= this.budget) break;
      if (now - old.used < this.hold) return false; // the oldest was read lately: the budget is in use
      this.delete(k);
    }
    if (this.total + pixels > this.budget) return false;
    this.map.set(key, { value, pixels, used: now });
    this.total += pixels;
    return true;
  }

  delete(key: K) {
    const e = this.map.get(key);
    if (!e) return;
    this.map.delete(key);
    this.total -= e.pixels;
    this.evicted(e.value, key);
  }

  /** Every entry whose value `gone` says, let go. */
  deleteWhere(gone: (value: V, key: K) => boolean) {
    for (const [k, e] of this.map) if (gone(e.value, k)) this.delete(k);
  }

  /** The pixels kept. */
  get pixels() {
    return this.total;
  }
  get length() {
    return this.map.size;
  }

  clear() {
    for (const k of [...this.map.keys()]) this.delete(k);
  }
}
