// A strip across the book's fold, its points set by the pose: a hard cover's spine (bowed between its boards), a
// perfect bound one's (flat, glued to the block), a stapled one's fold (the cover sheet wrapped round its sheets, a
// half round). Along x and z (the book's thickness), from the back cover's binding edge to the front's; along y the
// whole height; its u from the back cover's edge (0) to the front's (1).
import { BufferGeometry, Float32BufferAttribute, type Mesh } from 'three';

export const STRIP_STEPS = 12;

/** How a strip bows outward: a curve (`bow`: its depth, a share of its width; `off`: how far it stands off the block,
 *  cm), or a half round as deep as half its width. */
export type StripShape = { bow: number; off: number } | 'half';

/** The strip's geometry: its points set by `bendStrip`. */
export function stripGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  const n = (STRIP_STEPS + 1) * 2;
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(n * 3), 3));
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= STRIP_STEPS; i++) uv.push(i / STRIP_STEPS, 0, i / STRIP_STEPS, 1);
  for (let i = 0; i < STRIP_STEPS; i++) {
    const a = 2 * i;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** A point of the strip and its outward normal (x, z), `t` from its start to its end. */
function along(
  from: [number, number],
  to: [number, number],
  shape: StripShape,
  t: number,
): { x: number; z: number; nx: number; nz: number } {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const span = Math.hypot(dx, dz);
  // outward: the chord turned by a quarter, toward −x for the closed book
  const ox = span > 0 ? -dz / span : -1;
  const oz = span > 0 ? dx / span : 0;
  const mx = (from[0] + to[0]) / 2;
  const mz = (from[1] + to[1]) / 2;
  if (shape === 'half') {
    const c = Math.cos(Math.PI * t);
    const s = Math.sin(Math.PI * t);
    const nx = -(dx / (span || 1)) * c + ox * s;
    const nz = -(dz / (span || 1)) * c + oz * s;
    return { x: mx + (nx * span) / 2, z: mz + (nz * span) / 2, nx, nz };
  }
  const bulge = shape.bow * span;
  const cx = mx + ox * bulge * 2;
  const cz = mz + oz * bulge * 2;
  const u = 1 - t;
  const x = u * u * from[0] + 2 * u * t * cx + t * t * to[0] + ox * shape.off;
  const z = u * u * from[1] + 2 * u * t * cz + t * t * to[1] + oz * shape.off;
  // the tangent, turned outward: the normal
  const tx = 2 * u * (cx - from[0]) + 2 * t * (to[0] - cx);
  const tz = 2 * u * (cz - from[1]) + 2 * t * (to[1] - cz);
  const l = Math.hypot(tx, tz) || 1;
  return { x, z, nx: -tz / l, nz: tx / l };
}

/** The strip from the back cover's edge to the front's (x, z), `height` tall, bowed outward as `shape` says; too
 *  narrow (the open book), hidden. */
export function bendStrip(
  mesh: Mesh<BufferGeometry>,
  height: number,
  from: [number, number],
  to: [number, number],
  shape: StripShape,
): void {
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  mesh.visible = Math.hypot(to[0] - from[0], to[1] - from[1]) > 0.05;
  for (let i = 0; i <= STRIP_STEPS; i++) {
    const p = along(from, to, shape, i / STRIP_STEPS);
    for (const [k, y] of [
      [0, -height / 2],
      [1, height / 2],
    ] as const) {
      pos.setXYZ(2 * i + k, p.x, y, p.z);
      nor.setXYZ(2 * i + k, p.nx, 0, p.nz);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  g.computeBoundingSphere();
}
