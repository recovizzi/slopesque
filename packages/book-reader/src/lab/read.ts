// What the lab's pixel checks share: the canvas read just after a picture (a rectangle, the mean round a point), a
// picture drawn with some objects hidden (hidden after the pose, as the engine poses them, then shown again), a point
// of the world on the screen, and two readings of the same place compared channel by channel.
import type { Object3D, Vector3 } from 'three';
import type { BookEngine } from '../engine/engine.js';
import type { Rgb } from './colour.js';

/** The canvas's pixels in a rectangle of device pixels from its bottom left corner. */
function readPixels(e: BookEngine, x: number, y: number, w: number, h: number): Uint8Array {
  const gl = e.stage.renderer.getContext();
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}

/** The canvas's pixels in a rectangle (CSS pixels), just after a picture. */
export function readRect(e: BookEngine, r: { x: number; y: number; w: number; h: number }): Uint8Array {
  const { h, dpr } = e.stage.size;
  const w = Math.max(1, Math.round(r.w * dpr));
  return readPixels(e, Math.round(r.x * dpr), Math.round((h - r.y - r.h) * dpr), w, Math.max(1, Math.round(r.h * dpr)));
}

/** The mean colour of the canvas around a point (CSS pixels, `radius` device pixels round it), just after a picture. */
export function readAround(e: BookEngine, x: number, y: number, radius: number): Rgb {
  const { h, dpr } = e.stage.size;
  const side = 2 * radius + 1;
  const px = readPixels(e, Math.round(x * dpr) - radius, Math.round((h - y) * dpr) - radius, side, side);
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) sum[c]! += px[i + c]!;
  const n = side * side;
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}

/** A point of the world on the canvas (CSS pixels). */
export function screenAt(e: BookEngine, p: Vector3): { x: number; y: number } {
  const v = p.clone().project(e.stage.camera);
  const s = e.stage.size;
  return { x: ((v.x + 1) / 2) * s.w, y: ((1 - v.y) / 2) * s.h };
}

/** A picture drawn now with the objects `hidden` gives hidden, read by `read`; they are shown again after it, and the
 *  engine's other pose hooks (the debug layer) run as always. */
export function drawWithout<T>(
  e: Pick<BookEngine, 'onPose' | 'draw'>,
  hidden: () => Iterable<Object3D>,
  read: () => T,
): T {
  const was = new Map<Object3D, boolean>();
  const off = e.onPose(() => {
    for (const o of hidden()) {
      if (!was.has(o)) was.set(o, o.visible);
      o.visible = false;
    }
  });
  try {
    e.draw();
    return read();
  } finally {
    off();
    for (const [o, visible] of was) o.visible = visible;
  }
}

/** Two readings of the same pixels compared: how many differ by more than `step` on a channel (0 → 255), and the
 *  largest difference. */
export function changedPixels(a: Uint8Array, b: Uint8Array, step: number): { changed: number; worst: number } {
  let changed = 0;
  let worst = 0;
  for (let i = 0; i + 3 < Math.min(a.length, b.length); i += 4) {
    let d = 0;
    for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a[i + c]! - b[i + c]!));
    worst = Math.max(worst, d);
    if (d > step) changed++;
  }
  return { changed, worst };
}
