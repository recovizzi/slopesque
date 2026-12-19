// The 2D reader (spec « Lecteur de secours sans WebGL », F-162): the spreads as pictures side by side, a simple CSS
// turn, the same positions, controls, address and text as the 3D reader; − and + (the buttons, the keys) zoom the
// double page, dragged once zoomed (flat-zoom.ts). Used when WebGL 2 is missing, or when a lost context does not come
// back. The pictures of the spreads near (±2) are kept, the others freed.
import { coverBackSlot, spreadView, type BookDims } from '../book/layout.js';
import type { EngineBook, Picture } from '../book/source.js';
import { KEY_ZOOM } from '../interaction/interaction-machine.js';
import { pageKey, type TextureKey } from '../textures/keys.js';
import { FLAT_REST, flatTransform, panFlat, zoomFlat, type FlatView } from './flat-zoom.js';

export interface FlatReader {
  position(): number;
  goTo(position: number): void;
  next(): void;
  prev(): void;
  zoomIn(): void;
  zoomOut(): void;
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

/** The zoom of the double page in `box` (its pictures), dragged with a pointer once zoomed. */
function flatZoom(box: HTMLElement, max: number): { by(factor: number): void } {
  let view: FlatView = FLAT_REST;
  let drag: { id: number; x: number; y: number } | null = null;
  const size = () => {
    const pictures = [...box.querySelectorAll('img')];
    return { w: pictures.reduce((w, p) => w + p.offsetWidth, 0), h: Math.max(0, ...pictures.map(p => p.offsetHeight)) };
  };
  const show = (v: FlatView) => {
    view = v;
    box.style.transform = v.zoom > 1 ? flatTransform(v) : '';
    box.dataset.zoomed = String(v.zoom > 1);
  };
  box.addEventListener('pointerdown', e => {
    if (view.zoom <= 1) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    box.setPointerCapture?.(e.pointerId);
  });
  box.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    show(panFlat(view, e.clientX - drag.x, e.clientY - drag.y, size()));
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  const end = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) drag = null;
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  // A picture's own drag (the browser's) would cancel the pointer after its first move.
  box.addEventListener('dragstart', e => e.preventDefault());
  return { by: factor => show(zoomFlat(view, factor, max, size())) };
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
  const zoom = flatZoom(box, book.preset.camera.zoomMax);
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') goTo(position + 1);
    if (e.key === 'ArrowLeft') goTo(position - 1);
    if (e.key === '+' || e.key === '=') zoom.by(KEY_ZOOM);
    if (e.key === '-' || e.key === '−') zoom.by(1 / KEY_ZOOM);
  };
  window.addEventListener('keydown', key);
  void show(position);
  return {
    position: () => position,
    goTo,
    next: () => goTo(position + 1),
    prev: () => goTo(position - 1),
    zoomIn: () => zoom.by(KEY_ZOOM),
    zoomOut: () => zoom.by(1 / KEY_ZOOM),
    dispose() {
      window.removeEventListener('keydown', key);
      for (const u of urls.values()) free(u);
      box.remove();
    },
  };
}
