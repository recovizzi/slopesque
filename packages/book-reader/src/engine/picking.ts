// What lies under the pointer (spec T-042): two flat invisible rectangles — the left page and the right page, on the
// tops of their blocks — or the closed book's box; never the curled meshes. A ray from the camera through the
// pointer, in the book's own frame (it may be turned), gives the point; the leaf's frame follows (x from the binding,
// y from the leaf's bottom, mirrored on the left).
import { Box3, Matrix4, Ray, Vector2, Vector3, type Camera, type Object3D, type Raycaster } from 'three';
import { leafKind, leafSize, restZ, sheetsBySide, type BookDims } from '../book/layout.js';
import type { Hit } from '../interaction/interaction-machine.js';
import type { Vec2 } from '../math.js';
import { canGrab } from '../turns/hand.js';

export interface Proxy {
  side: 'left' | 'right';
  /** The leaf on top of that side (the one a hand would take). */
  leaf: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z: number;
}

/** The top of a side at rest: its top sheet on its block, or a board's inner face (open, a board lies on the ground;
 *  a soft cover on it). */
const topZ = (d: BookDims, leaf: number, count: number): number =>
  leafKind(d, leaf) === 'sheet' ? restZ(d, count) : d.soft ? 0 : d.tc;

/** The proxies of an open book whose `left` leaves are on the left (none when it is closed). */
export function proxies(d: BookDims, left: number): Proxy[] {
  if (left < 1 || left > d.leaves - 1) return [];
  const counts = sheetsBySide(d, left);
  return (
    [
      ['left', left - 1, counts.left],
      ['right', left, counts.right],
    ] as const
  ).map(([side, leaf, count]) => {
    const { w, h } = leafSize(d, leaf);
    return {
      side,
      leaf,
      x0: side === 'left' ? -w : 0,
      x1: side === 'left' ? 0 : w,
      y0: -h / 2,
      y1: h / 2,
      z: topZ(d, leaf, count),
    };
  });
}

/** The ray through a pointer (canvas CSS pixels), in the book's frame. */
export function bookRay(
  raycaster: Raycaster,
  camera: Camera,
  content: Object3D,
  x: number,
  y: number,
  size: { w: number; h: number },
): Ray {
  raycaster.setFromCamera(new Vector2((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), camera);
  const inverse = new Matrix4().copy(content.matrixWorld).invert();
  return raycaster.ray.clone().applyMatrix4(inverse);
}

/** Where a ray meets the plane z = `z` of the book's frame; null when it runs along it or away. */
export function onPlane(ray: Ray, z: number): Vec2 | null {
  const dz = ray.direction.z;
  if (Math.abs(dz) < 1e-9) return null;
  const t = (z - ray.origin.z) / dz;
  if (t < 0) return null;
  return { x: ray.origin.x + ray.direction.x * t, y: ray.origin.y + ray.direction.y * t };
}

/** A point of the book's plane in a leaf's frame (`dir`: 1 a leaf on the right, −1 on the left). */
export const toLeaf = (p: Vec2, dir: 1 | -1, h: number): Vec2 => ({ x: dir * p.x, y: p.y + h / 2 });

export interface PickContext {
  d: BookDims;
  /** Leaves on the left at rest, and the cover the book is closed on (null: open). */
  left: number;
  closed: 'front' | 'back' | null;
  hoverZone: number;
  /** The outer part of a page a hand can take (`curl.grabZone`). */
  grabZone: number;
  /** The pointer's half of the view. */
  half: 'left' | 'right';
}

/** What is under the ray. */
export function pick(ray: Ray, c: PickContext): Hit {
  const { d } = c;
  if (c.closed) {
    const front = c.closed === 'front';
    const box = new Box3(
      new Vector3(front ? 0 : -d.boardW, -d.boardH / 2, 0),
      new Vector3(front ? d.boardW : 0, d.boardH / 2, 2 * d.tc + d.block),
    );
    const at = ray.intersectBox(box, new Vector3());
    if (!at) return { zone: 'none' };
    const edge = front ? at.x > d.boardW * 0.8 : at.x < -d.boardW * 0.8;
    return { zone: 'closed', edge };
  }
  for (const p of proxies(d, c.left)) {
    const at = onPlane(ray, p.z);
    if (!at || at.x < p.x0 || at.x > p.x1 || at.y < p.y0 || at.y > p.y1) continue;
    const dir = p.side === 'right' ? 1 : -1;
    const { w, h } = leafSize(d, p.leaf);
    const q = toLeaf(at, dir, h);
    const nearEdge = q.x > w * (1 - c.hoverZone);
    const corner = !nearEdge ? null : q.y > h * (1 - c.hoverZone) ? 'top' : q.y < h * c.hoverZone ? 'bottom' : null;
    return { zone: 'page', side: p.side, x: q.x, y: q.y, corner, half: c.half, grab: canGrab(q.x, w, c.grabZone) };
  }
  return { zone: 'none' };
}
