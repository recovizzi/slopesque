// What the off-screen renderer (renderer.ts) draws with: Fabric objects built once everything they show is ready (a
// few rounds while pictures decode and fonts load), drawn on a StaticCanvas of a size through a view, and the canvas
// read back — encoded by the browser (PNG, or WebP when every pixel is opaque), as pixels, or copied.
import { StaticCanvas, type FabricObject, type TMat2D } from 'fabric';
import type { Rect, RecipeStep } from '@slopesque/draw';
import { PICTURE_QUALITY } from '../still';

export type Surface = HTMLCanvasElement | OffscreenCanvas;
export type Reader<T> = (el: Surface) => Promise<T>;
export interface Made {
  objs: FabricObject[];
  pending: Promise<unknown>[];
}

export const encode = (el: Surface, type: string, quality?: number): Promise<Blob> =>
  el instanceof OffscreenCanvas
    ? el.convertToBlob({ type, quality })
    : new Promise((resolve, reject) =>
        el.toBlob(b => (b ? resolve(b) : reject(new Error('render: the browser made no picture'))), type, quality),
      );

export const pixelsOf = (el: Surface) => el.getContext('2d')?.getImageData(0, 0, el.width, el.height);

/** Every pixel of the canvas is opaque. */
function opaque(el: Surface): boolean {
  const data = pixelsOf(el)?.data;
  if (!data) return false;
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return false;
  return true;
}

/** Building again while pictures arrive: a few rounds at most (a file, then a stamp's picture, a composition's). */
const ROUNDS = 4;

/** Objects once everything they show is ready (what is still missing after a few rounds: left empty). */
export async function settled(make: () => Made): Promise<FabricObject[]> {
  let m = make();
  for (let i = 0; m.pending.length && i < ROUNDS; i++) {
    await Promise.all(m.pending).catch(() => undefined);
    m = make();
  }
  return m.objs;
}

export const fontsOf = (steps: readonly RecipeStep[]) =>
  steps.flatMap(s => (s.layer.kind === 'text' ? [s.layer.font] : []));
export const viewOf = (box: Rect, k: number): TMat2D => [k, 0, 0, k, -box.x * k, -box.y * k];

/** A copy of a canvas' pixels. */
export function copyOf(el: Surface): OffscreenCanvas {
  const out = new OffscreenCanvas(el.width, el.height);
  out.getContext('2d')?.drawImage(el, 0, 0);
  return out;
}

/** Objects drawn on a canvas of `size` through `view`, then given to `take`. */
export async function drawObjects<T>(
  make: () => Made,
  size: { width: number; height: number; background: string },
  view: TMat2D,
  take: (el: HTMLCanvasElement) => Promise<T> | T,
): Promise<T> {
  const objs = await settled(make);
  const canvas = new StaticCanvas(undefined, {
    width: size.width,
    height: size.height,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
    backgroundColor: size.background,
  });
  try {
    canvas.setViewportTransform(view);
    if (objs.length) canvas.add(...objs);
    canvas.renderAll();
    return await take(canvas.getElement());
  } finally {
    void canvas.dispose();
  }
}

/** The picture's bytes in `type` (`auto`: WebP when every pixel is opaque, else PNG), with its pixels' size. */
export async function encodeAs(el: Surface, type: 'image/png' | 'image/webp' | 'auto', w: number, h: number) {
  const t = type === 'auto' ? (opaque(el) ? 'image/webp' : 'image/png') : type;
  return { blob: await encode(el, t, PICTURE_QUALITY), w, h };
}
