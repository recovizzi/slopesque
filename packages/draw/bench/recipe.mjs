// The time of a frame's recipe (add-draw-motion design.md § 13, the model's part): an animation of 150 frames of
// 100 ms with an animated layer, shapes, evolving layers and a chain of three nested compositions (each of 30 frames
// of 50 ms, with shapes and an evolving layer), every frame's recipe computed — after an edit (a new document: the
// recipes and the level views computed again, the layers' states memoised) and again (memoised). The web's own bench
// (tests/e2e/bench/motion.mjs) measures the rendering.
// Usage (after `pnpm build`): pnpm --filter @slopesque/draw bench
import {
  addFrame,
  emptyDocument,
  frameRecipe,
  FULL_PROFILE,
  makeComp,
  makeShape,
  newId,
  poseOf,
} from '../dist/index.js';

const ROUNDS = 40;

function animated(n) {
  let d = emptyDocument({ format: 'square', background: null, animated: true });
  for (let i = 1; i < n; i++) {
    const r = addFrame(d, d.timeline.frames[i - 1].id, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    d = r.doc;
  }
  return d;
}
const shape = (d, i) =>
  makeShape(d, { shape: i % 2 ? 'star' : 'rect', w: 80, h: 60, strokeWidth: 2 }, { x: 50 * i, y: 100 });
/** An evolving shape from frame `a` to frame `b` of its level. */
function evolving(l, a, b) {
  const pose = poseOf(l);
  const end = { ...pose, t: { ...pose.t, x: pose.t.x + 300, rotation: 90 } };
  const step = (frame, p) => ({ frame, pose: p, ease: 'smooth', spin: 'cw', turns: 0 });
  return { ...l, motion: { keys: [step(a, pose), step(b, end)] } };
}

const project = animated(150);
let inner = null;
for (let depth = 0; depth < 3; depth++) {
  const frames = Array.from({ length: 30 }, () => ({ id: newId(), ms: 50 }));
  const layers = [shape(project, 1), shape(project, 2), evolving(shape(project, 3), frames[0].id, frames[29].id)];
  if (inner) layers.push(inner);
  inner = makeComp(project, { layers, timeline: { frames }, playback: 'loop' });
}
const f = project.timeline.frames.map(x => x.id);
const doc = {
  ...project,
  layers: [
    ...project.layers,
    shape(project, 4),
    evolving(shape(project, 5), f[0], f[149]),
    evolving(shape(project, 6), f[20], f[80]),
    inner,
  ],
};

function pass(d) {
  const t0 = performance.now();
  for (const id of f) frameRecipe(d, id);
  return (performance.now() - t0) / f.length;
}

pass({ ...doc }); // warm the engine up
const edited = [];
const memo = [];
for (let i = 0; i < ROUNDS; i++) {
  const d = { ...doc }; // a new document: an edit
  edited.push(pass(d));
  memo.push(pass(d));
}
const median = xs => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
console.log(`frameRecipe, 150 frames, 3 nested compositions, ${ROUNDS} rounds — per frame:`);
console.log(
  `  after an edit: ${(median(edited) * 1000).toFixed(1)} µs (median), memoised: ${(median(memo) * 1000).toFixed(2)} µs`,
);
