// A small least-recently-used cache (design.md § 9 « En mémoire »: about 16 composed frames kept): a read moves an
// entry to the front; past `size`, the oldest leaves and is handed to `evicted` (a canvas released, an URL revoked).
export class Lru<K, V> {
  private readonly map = new Map<K, V>();

  constructor(
    readonly size: number,
    private readonly evicted: (value: V, key: K) => void = () => {},
  ) {}

  get(key: K): V | undefined {
    const v = this.map.get(key);
    if (v === undefined) return undefined;
    this.map.delete(key);
    this.map.set(key, v);
    return v;
  }

  has(key: K): boolean {
    return this.map.has(key);
  }

  set(key: K, value: V) {
    const old = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    if (old !== undefined && old !== value) this.evicted(old, key);
    while (this.map.size > this.size) {
      const [k, v] = this.map.entries().next().value!;
      this.map.delete(k);
      this.evicted(v, k);
    }
  }

  get length() {
    return this.map.size;
  }

  /** Every entry let go. */
  clear() {
    const all = [...this.map];
    this.map.clear();
    for (const [k, v] of all) this.evicted(v, k);
  }
}
