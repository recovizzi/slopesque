// @slopesque/book-reader/lab — what only `?book-lab` uses (F-104…F-108): the ambient occlusion and the depth of field
// (off by default, T-082, T-083), the debugging helpers, the GPU checks of the curl's and the gutter's two copies,
// the colour fidelity measured on the demo book's chart (T-133), the engine's numbers, its leaves measured at a moment
// of a turn, the blocks never showing through the pages, nothing but a turning leaf over an endpaper (drawn, or by its
// pose; with the witness of the old blocks), what each spread shows of the book's textures.
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import type { BookEngine } from '../engine/engine.js';
import { setExtraPass } from '../scene/post.js';
import { turnProgress } from '../turns/flipper.js';
import { leavesOf } from '../turns/leaf-pose.js';
import { checkLeaves, type LeavesCheck } from './turn-check.js';

export { curlEquivalence, type CurlCheck } from './curl-check.js';
export { gutterEquivalence, type GutterShapeCheck } from './gutter-shape-check.js';
export { colourFidelity, FIDELITY_MAX_MEAN, type ColourCheck, type PatchReading } from './fidelity.js';
export { DebugLayer, type DebugFlags } from './debug.js';
export type { LeavesCheck } from './turn-check.js';
export { gutterColumn, type GutterCheck } from './gutter-check.js';
export { foldCheck, type FoldCheck } from './fold-check.js';
export { bandsCheck, BAND_STEP, type BandsCheck } from './bands-check.js';
export { endpaperCheck, type EndpaperCheck } from './endpaper-check.js';
export { endpaperPose, endpaperWitness, type EndpaperPose, type EndpaperSide } from './endpaper-pose.js';
export { seenAt } from '../textures/lod.js';
export { DEMO_FIXTURES } from '../demo/fixtures.js';

export interface LabPasses {
  setAo(on: boolean): void;
  setDof(on: boolean, aperture?: number): void;
  dispose(): void;
}

/** The lab's extra passes on an engine (put in before its finishing pass). */
export function labPasses(engine: BookEngine): LabPasses {
  const { scene, camera, post, size } = engine.stage;
  let ao: GTAOPass | null = null;
  let dof: BokehPass | null = null;
  return {
    setAo(on) {
      ao ??= new GTAOPass(scene, camera, size.w, size.h);
      setExtraPass(post, ao, on);
      engine.resize();
    },
    setDof(on, aperture = 0.0006) {
      const focus = engine.reading.rig.frame?.d ?? 60;
      dof ??= new BokehPass(scene, camera, { focus, aperture, maxblur: 0.008 });
      const u = dof.materialBokeh.uniforms;
      u.focus!.value = focus;
      u.aperture!.value = aperture;
      setExtraPass(post, dof, on);
      engine.resize();
    },
    dispose() {
      ao?.dispose();
      dof?.dispose();
    },
  };
}

/** What the lab shows of the engine: frames drawn, GPU textures, draw calls. */
export function engineNumbers(engine: BookEngine): {
  textureMb: number;
  calls: number;
  triangles: number;
  quality: string;
} {
  const info = engine.stage.renderer.info;
  return {
    textureMb: engine.store.bytes() / (1024 * 1024),
    calls: info.render.calls,
    triangles: info.render.triangles,
    quality: engine.quality,
  };
}

/** An engine's leaves at this moment, as its materials place them (`checkLeaves`), and its first turn's progress. */
export function leavesCheck(engine: BookEngine): LeavesCheck & { p: number | null } {
  const g = engine.meshes.sheetGeometry.parameters;
  const t = engine.reading.flipper.turns[0];
  return {
    ...checkLeaves(engine.dims, leavesOf(engine.reading, [g.widthSegments, g.heightSegments])),
    p: t ? turnProgress(t) : null,
  };
}
