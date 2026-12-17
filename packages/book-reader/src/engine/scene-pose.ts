// The scene placed for a moment of the reading: the book's leaves (poseBook), the whole book moved by its arrival
// and turned by hand when closed (about its own center, pushed away from the camera as its turn brings its spine and
// far edge into depth, so that it stays framed), its shadow on the ground, the camera.
import { sheetsBySide } from '../book/layout.js';
import { deg } from '../math.js';
import type { BookMeshes } from '../scene/book-mesh.js';
import { poseBook } from '../scene/book-pose.js';
import { shapeShadow } from '../scene/contact-shadow.js';
import { groundBox } from './rig.js';
import type { Reading } from './reading.js';
import type { Stage } from './stage.js';

export function poseScene(b: BookMeshes, stage: Stage, r: Reading, segments: [number, number]): void {
  const d = b.dims;
  const f = r.flipper;
  poseBook(b, stage.shared, {
    flipper: f,
    shown: r.shown,
    target: sheetsBySide(d, f.left),
    curl: r.preset.curl,
    segments,
    dim: r.dim,
    // an older preset has no soft cover's group: a hard cover never reads it
    stiffness: d.soft ? r.preset.softCover.stiffness : 1,
    // a perfect bound block, glued: its pages open less flat
    rise: d.soft && d.spined ? r.preset.perfectBound : null,
  });
  const frame = r.rig.frame;
  if (frame) stage.place(frame);

  // the book's center when closed (on the cover it lies on): the axis it turns about
  const height = 2 * d.tc + d.block;
  const cx = f.left >= d.leaves ? -d.boardW / 2 : d.boardW / 2;
  b.content.position.set(-cx, 0, -height / 2);
  const viewHeight = frame ? 2 * frame.d * Math.tan(deg(r.preset.camera.fovDeg) / 2) : 0;
  const a = r.arrivalPose(viewHeight);
  const tilt = frame?.tilt ?? 0;
  const lift = a?.y ?? 0;
  const turned = Math.abs(Math.sin(r.rotation.yaw));
  const back = turned * d.boardW;
  b.root.position.set(
    cx,
    lift * Math.cos(tilt) + back * Math.sin(tilt),
    height / 2 + lift * Math.sin(tilt) - back * Math.cos(tilt),
  );
  b.root.rotation.set((a?.tilt ?? 0) + r.rotation.pitch, (a?.yaw ?? 0) + r.rotation.yaw, 0, 'XYZ');
  b.root.visible = r.arrived || !!a;
  stage.shared.uReveal.value = a ? a.opacity : 1;
  stage.shared.uPagesH.value = d.H;
  b.root.updateMatrixWorld(true);

  // the ground's shadow under what lies on it (the spread, the cover; a cover in the air only below its edge),
  // growing as it lands, narrowing to the book's thickness and fading as it is turned off the ground
  const box = groundBox(d, f);
  const hw = (box.x1 - box.x0) / 2;
  shapeShadow(stage.shadow, {
    cx: (box.x0 + box.x1) / 2,
    cy: 0,
    hw: hw + (height / 2 - hw) * turned,
    hh: d.boardH / 2,
    strength: (b.root.visible ? (a ? a.shadow : 1) : 0) * (1 - turned) ** 2,
    spread: 1.2 + (0.8 * d.boardW) / 20,
  });
}
