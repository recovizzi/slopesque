// A downloaded file made in parts (spec T-176): its bytes as they are made, gathered into Blobs a few megabytes at a
// time — the browser may keep a Blob out of the page's memory —, never one array nor one string of the whole file.
const FLUSH_BYTES = 4 * 1024 * 1024;

export class BlobParts {
  private parts: Blob[] = [];
  private pending: Uint8Array<ArrayBuffer>[] = [];
  private pendingBytes = 0;
  private total = 0;

  push(chunk: Uint8Array) {
    this.pending.push(new Uint8Array(chunk));
    this.pendingBytes += chunk.length;
    this.total += chunk.length;
    if (this.pendingBytes >= FLUSH_BYTES) this.flush();
  }

  private flush() {
    if (this.pending.length) this.parts.push(new Blob(this.pending));
    this.pending = [];
    this.pendingBytes = 0;
  }

  /** The bytes so far. */
  get size(): number {
    return this.total;
  }

  /** The whole file. */
  blob(type: string): Blob {
    this.flush();
    return new Blob(this.parts, { type });
  }
}
