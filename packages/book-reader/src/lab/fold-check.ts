// A stapled book's fold as drawn, read on the canvas (the book closed on its cover, turned by the caller so that its
// fold shows): points of the fold, away from the staples' crowns (their wire and one wire round it), read with
// the staples and without them — the staples change nothing off their wire; and the fold near its front edge against
// the cover beside it at the same height — the fold continues the cover.
import { Line3, Vector3, type Object3D } from 'three';
import type { BookEngine } from '../engine/engine.js';
import { deltaE2000, rgbLab, type Lab } from './colour.js';
import { readAround } from './fidelity.js';

export interface FoldCheck {
  /** The mean ΔE2000 between the fold with its staples and without them, off their wire. */
  staples: number;
  /** The mean ΔE2000 between the fold by its front edge and the front cover beside it. */
  edge: number;
  /** The fold's points read (off the staples). */
  points: number;
}

/** The fold's points read: across it (steps of its strip, its edges left out) and along it. */
const ALONG = 24;
/** How far from the fold's edge the cover is read (cm), and which step of the fold by that edge. */
const COVER_IN = 0.4;

const screen = (e: BookEngine, p: Vector3) => {
  const v = p.clone().project(e.stage.camera);
  const s = e.stage.size;
  return { x: ((v.x + 1) / 2) * s.w, y: ((1 - v.y) / 2) * s.h };
};

/** Every point's colour on a picture drawn now, with `hide` hidden. */
function readAll(e: BookEngine, points: Vector3[], hide: Object3D | null): Lab[] {
  e.afterPose = hide ? () => void (hide.visible = false) : null;
  e.draw();
  const out = points.map(p => {
    const at = screen(e, p);
    return rgbLab(readAround(e, at.x, at.y, 0));
  });
  e.afterPose = null;
  return out;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

export function foldCheck(e: BookEngine): FoldCheck | null {
  const c = e.meshes.covers;
  const s = e.meshes.staples;
  if (c.kind !== 'soft' || !c.fold || !s || e.reading.flipper.left > 0) return null;
  e.draw();
  const fold = c.fold;
  const pos = fold.geometry.getAttribute('position');
  const steps = pos.count / 2 - 1;
  const world = (i: number) => new Vector3().fromBufferAttribute(pos, i).applyMatrix4(fold.matrixWorld);
  // the crowns' wires, in the world
  const crownGeometry = s.geometries[1];
  crownGeometry?.computeBoundingBox();
  const half = crownGeometry?.boundingBox?.max.y ?? 0;
  const wires = s.crowns.flatMap(top => {
    const crown = top.children[0];
    if (!crown) return [];
    return [
      new Line3(
        new Vector3(0, -half, 0).applyMatrix4(crown.matrixWorld),
        new Vector3(0, half, 0).applyMatrix4(crown.matrixWorld),
      ),
    ];
  });
  const off = 1.5 * s.wireCm;
  const along = (i: number, j: number) => world(2 * i).lerp(world(2 * i + 1), (j + 0.5) / ALONG);
  const points: Vector3[] = [];
  for (let i = 1; i < steps; i++)
    for (let j = 0; j < ALONG; j++) {
      const p = along(i, j);
      if (wires.every(w => w.closestPointToPoint(p, true, new Vector3()).distanceTo(p) > off)) points.push(p);
    }
  const withStaples = readAll(e, points, null);
  const without = readAll(e, points, s.outside);
  const staples = mean(withStaples.map((a, i) => deltaE2000(a, without[i]!)));
  // the fold's last step but one by the front cover's edge, and the cover a little in from it, at the same heights
  const front = c.front.position.z;
  const rows = [...Array(ALONG).keys()];
  const byEdge = rows.map(j => along(steps - 1, j));
  const cover = rows.map(j =>
    new Vector3(COVER_IN, ((j + 0.5) / ALONG - 0.5) * e.dims.H, front).applyMatrix4(e.meshes.content.matrixWorld),
  );
  const [a, b] = [readAll(e, byEdge, s.outside), readAll(e, cover, s.outside)];
  const edge = mean(a.map((x, i) => deltaE2000(x, b[i]!)));
  return { staples, edge, points: points.length };
}
