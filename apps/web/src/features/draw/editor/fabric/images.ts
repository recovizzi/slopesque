// The pictures of a document's image layers, decoded once per blob and shared by the interactive canvas and the
// off-screen renderer of one editor. Fabric makes the elements (util.loadImage); the object URL is released as soon
// as the picture is decoded.
import { util } from 'fabric';
import type { BlobId } from '@slopesque/draw';

export class ImageCache {
  private readonly ready = new Map<BlobId, HTMLImageElement>();
  private readonly loading = new Map<BlobId, Promise<HTMLImageElement | null>>();

  /** The decoded picture, if it is ready. */
  get(id: BlobId): HTMLImageElement | undefined {
    return this.ready.get(id);
  }

  /** The picture of a blob, decoded once (null: it could not be read). */
  load(id: BlobId, blob: Blob): Promise<HTMLImageElement | null> {
    const ready = this.ready.get(id);
    if (ready) return Promise.resolve(ready);
    let p = this.loading.get(id);
    if (!p) {
      const url = URL.createObjectURL(blob);
      p = util
        .loadImage(url)
        .then(img => (this.ready.set(id, img), img))
        .catch(() => null)
        .finally(() => {
          URL.revokeObjectURL(url);
          this.loading.delete(id);
        });
      this.loading.set(id, p);
    }
    return p;
  }

  clear() {
    this.ready.clear();
  }
}
