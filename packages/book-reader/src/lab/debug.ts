// The lab's debugging helpers (F-107): the grid of the leaves that curl (wireframe), the turning page's fold axis (its
// curl as drawn: `turnCurl`), its grab point and pointer, the proxies the pointer is tested on (hit boxes). Lines in
// the book's frame, drawn over it; nothing made while every helper is off.
import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments, type Object3D } from 'three';
import { curlFrame } from '../curl/curl.js';
import { leafSize } from '../book/layout.js';
import { proxies } from '../engine/picking.js';
import type { BookEngine } from '../engine/engine.js';
import { curledLeaves } from '../scene/book-mesh.js';
import { leavesOf, turnCurl } from '../turns/leaf-pose.js';

export interface DebugFlags {
  wireframe: boolean;
  foldAxis: boolean;
  anchor: boolean;
  hitBoxes: boolean;
}

export class DebugLayer {
  readonly lines: LineSegments<BufferGeometry, LineBasicMaterial>;
  flags: DebugFlags = { wireframe: false, foldAxis: false, anchor: false, hitBoxes: false };
  private readonly off: () => void;

  constructor(private readonly engine: BookEngine) {
    this.lines = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: 0xff3b6b, depthTest: false }));
    this.lines.renderOrder = 100;
    this.lines.frustumCulled = false;
    (engine.meshes.content as Object3D).add(this.lines);
    this.off = engine.onPose(() => this.update());
  }

  set(flags: Partial<DebugFlags>): void {
    this.flags = { ...this.flags, ...flags };
    for (const [, s] of curledLeaves(this.engine.meshes)) s.material.wireframe = this.flags.wireframe;
    this.engine.wake();
  }

  /** The lines for the state drawn. */
  update(): void {
    const { foldAxis, anchor, hitBoxes } = this.flags;
    if (!foldAxis && !anchor && !hitBoxes) {
      this.lines.visible = false;
      return;
    }
    const e = this.engine;
    const d = e.dims;
    const r = e.reading;
    const g = e.meshes.sheetGeometry.parameters;
    const leaves = leavesOf(r, [g.widthSegments, g.heightSegments]);
    const pts: number[] = [];
    const seg = (a: number[], b: number[]) => pts.push(...a, ...b);
    if (hitBoxes)
      for (const p of proxies(d, r.flipper.left)) {
        const c = [
          [p.x0, p.y0],
          [p.x1, p.y0],
          [p.x1, p.y1],
          [p.x0, p.y1],
        ];
        for (let i = 0; i < 4; i++) seg([...c[i]!, p.z + 0.05], [...c[(i + 1) % 4]!, p.z + 0.05]);
      }
    for (const t of r.flipper.turns) {
      const { h } = leafSize(d, t.leaf);
      const z = 2 * d.tc + d.block + 0.1;
      const at = (x: number, y: number) => [t.dir * x, y - h / 2, z];
      if (anchor) {
        const k = 0.4;
        seg(at(t.G.x - k, t.G.y), at(t.G.x + k, t.G.y));
        seg(at(t.G.x, t.G.y - k), at(t.G.x, t.G.y + k));
        seg(at(t.T.x - k, t.T.y - k), at(t.T.x + k, t.T.y + k));
        seg(at(t.T.x - k, t.T.y + k), at(t.T.x + k, t.T.y - k));
      }
      if (foldAxis) {
        const f = curlFrame(turnCurl(d, leaves, t));
        if (!f.flat) seg(at(f.ax - f.ny * h * 2, f.ay + f.nx * h * 2), at(f.ax + f.ny * h * 2, f.ay - f.nx * h * 2));
      }
    }
    const lines = new BufferGeometry();
    lines.setAttribute('position', new Float32BufferAttribute(pts, 3));
    this.lines.geometry.dispose();
    this.lines.geometry = lines;
    this.lines.visible = pts.length > 0;
  }

  dispose(): void {
    this.off();
    this.lines.removeFromParent();
    this.lines.geometry.dispose();
    this.lines.material.dispose();
  }
}
