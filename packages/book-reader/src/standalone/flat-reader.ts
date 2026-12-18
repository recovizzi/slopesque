// The 2D reader (spec « Lecteur de secours sans WebGL », F-162): the spreads as pictures side by side, a simple CSS
// turn, the same positions, controls, address and text as the 3D reader. Used when WebGL 2 is missing, or when a
// lost context does not come back. The pictures of the spreads near (±2) are kept, the others freed.
import { coverBackSlot, spreadView, type BookDims } from '../book/layout.js';
import type { EngineBook, Picture } from '../book/source.js';
import { pageKey, type TextureKey } from '../textures/keys.js';

export interface FlatReader {
  position(): number;
  goTo(position: number): void;
  next(): void;
  prev(): void;
  dispose(): void;
}

async function urlOf(p: Picture): Promise<string> {
  if (p instanceof Blob) return URL.createObjectURL(p);
  if (typeof OffscreenCanvas !== 'undefined' && p instanceof OffscreenCanvas)
    return URL.createObjectURL(await p.convertToBlob());
  if (p instanceof HTMLCanvasElement) return p.toDataURL();
  if (p instanceof HTMLImageElement) return p.src;
  const c = new OffscreenCanvas(p.width, p.height);
  const g = c.getContext('2d');
  if (p instanceof ImageData) g?.putImageData(p, 0, 0);
  else g?.drawImage(p, 0, 0);
  return URL.createObjectURL(await c.convertToBlob());
}

/** The spreads on each side of the one shown whose pictures are kept. */
const NEAR = 2;

/** The pictures a position shows, left to right. */
function keysOf(d: BookDims, position: number): TextureKey[] {
  const v = spreadView(d, position);
  if (v.closed === 'front') return [pageKey(0)];
  if (v.closed === 'back') return [pageKey(coverBackSlot(d))];
  return [v.left === null ? 'endpaper-front' : pageKey(v.left), v.right === null ? 'endpaper-back' : pageKey(v.right)];
}

/** The 2D reader in `root`, showing `start`; `onSpread` hears each move after it (not `start`). */
export function mountFlatReader(
  root: HTMLElement,
  book: EngineBook,
  d: BookDims,
  start: number,
  reduced: boolean,
  onSpread: (position: number) => void,
): FlatReader {
  const box = document.createElement('div');
  box.className = 'mph-flat';
  root.append(box);
  const urls = new Map<TextureKey, Promise<string | null>>();
  const url = (k: TextureKey) => {
    let u = urls.get(k);
    if (!u) {
      u = book.source
        .load(k, 'full')
        .then(p => (p ? urlOf(p) : null))
        .catch(() => null);
      urls.set(k, u);
    }
    return u;
  };
  const free = (u: Promise<string | null>) => void u.then(s => s?.startsWith('blob:') && URL.revokeObjectURL(s));
  /** The pictures of the spreads far from `p` freed (decoded again if the reader comes back). */
  const keepNear = (p: number) => {
    const near = new Set<TextureKey>();
    for (let q = Math.max(0, p - NEAR); q <= Math.min(d.leaves, p + NEAR); q++)
      for (const k of keysOf(d, q)) near.add(k);
    for (const [k, u] of urls)
      if (!near.has(k)) {
        urls.delete(k);
        free(u);
      }
  };
  const clamp = (p: number) => Math.max(0, Math.min(d.leaves, p));
  let position = clamp(start);
  let shown = 0;
  const show = async (p: number) => {
    const ticket = ++shown;
    box.dataset.turning = 'true';
    const [srcs] = await Promise.all([
      Promise.all(keysOf(d, p).map(url)),
      new Promise(r => setTimeout(r, reduced ? 0 : 250)),
    ]);
    if (ticket !== shown) return;
    box.replaceChildren(
      ...srcs.map(src => {
        const img = document.createElement('img');
        img.alt = '';
        if (src) img.src = src;
        return img;
      }),
    );
    box.dataset.turning = 'false';
  };
  const goTo = (p: number) => {
    position = clamp(p);
    keepNear(position);
    void show(position);
    onSpread(position);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') goTo(position + 1);
    if (e.key === 'ArrowLeft') goTo(position - 1);
  };
  window.addEventListener('keydown', key);
  void show(position);
  return {
    position: () => position,
    goTo,
    next: () => goTo(position + 1),
    prev: () => goTo(position - 1),
    dispose() {
      window.removeEventListener('keydown', key);
      for (const u of urls.values()) free(u);
      box.remove();
    },
  };
}
