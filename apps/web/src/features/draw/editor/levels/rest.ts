// The rest of the project around the open composition (add-draw-motion design.md § 11; spec « Composition : entrer et
// appliquer »), pure: what the canvas shows at 30 % under and over the open level — each parent level's layers below
// and above the composition that leads down to it, at the parent's frame that shows the composition's current frame
// (the frame the editor was on in that parent when it still shows it, else the first that does), each brought into
// the open level's plane through the inverse of the compositions' matrices (a composition turned in its parent: the
// rest turned around it). Its key says when the pictures must be made again (the same layers at the same places:
// nothing to redo while one works inside the composition).
import {
  compAt,
  compFrameAt,
  compMatrix,
  frameIndex,
  IDENTITY_MATRIX,
  invertMatrix,
  layerAt,
  levelRecipe,
  levelView,
  multiplyMatrix,
  spanIndices,
  type CompLayer,
  type DrawDocument,
  type Id,
  type LevelPath,
  type Matrix,
} from '@slopesque/draw';
import type { RecipePart } from '../engine/types';
import { measureText } from '../fonts/measure';

/** The rest of the project: the parts under the open level (the project's first) and over it (the project's last). */
export interface RestParts {
  under: RecipePart[];
  over: RecipePart[];
  /** The same key: the same pictures. */
  key: string;
}

/** The parent's frames where the composition shows (its span; every frame without one). */
function shownRange(parent: DrawDocument, comp: CompLayer): [number, number] | null {
  const s = spanIndices(parent, comp);
  if (s === 'none') return null;
  return s === 'all' ? [0, (parent.timeline?.frames.length ?? 1) - 1] : [s.from, s.to];
}

/** The frame index of each level above the open one (the project first): see the head comment. `open`: the open
 *  level's frame index (null: a still level); `remembered`: the frame the editor was on in a level. */
export function restIndices(
  doc: DrawDocument,
  path: LevelPath,
  open: number | null,
  remembered: (p: LevelPath) => Id | null,
): (number | null)[] {
  const out: (number | null)[] = [];
  let child = open;
  for (let j = path.length - 1; j >= 0; j--) {
    const parentPath = path.slice(0, j);
    const parent = levelView(doc, parentPath);
    const comp = compAt(doc, path.slice(0, j + 1));
    if (!parent?.timeline || !comp) {
      out[j] = child = null;
      continue;
    }
    const was = remembered(parentPath);
    const at = was ? frameIndex(parent, was) : -1;
    const range = shownRange(parent, comp);
    const shows = (i: number) =>
      !!range && i >= range[0] && i <= range[1] && (child === null || compFrameAt(parent, comp, i) === child);
    let i = at >= 0 && shows(at) ? at : -1;
    for (let k = range?.[0] ?? 0; i < 0 && range && k <= range[1]; k++) if (shows(k)) i = k;
    out[j] = child = i >= 0 ? i : Math.max(0, at);
  }
  return out;
}

const refs = new WeakMap<object, number>();
let lastRef = 0;
const ref = (o: object) => {
  let n = refs.get(o);
  if (n === undefined) refs.set(o, (n = ++lastRef));
  return n;
};

/** The parts of the rest (see the head comment), at the frames `indices` gives (restIndices). */
export function restParts(doc: DrawDocument, path: LevelPath, indices: readonly (number | null)[]): RestParts {
  const under: RecipePart[] = [];
  const over: RecipePart[] = [];
  const keys: string[] = [];
  let toOpen: Matrix = IDENTITY_MATRIX; // a parent's plane to the open level's
  for (let j = path.length - 1; j >= 0; j--) {
    const parent = levelView(doc, path.slice(0, j));
    const comp = compAt(doc, path.slice(0, j + 1));
    if (!parent || !comp) continue;
    const index = indices[j] ?? null;
    const state = layerAt(parent, comp, index, { measure: measureText });
    const m = state.kind === 'comp' ? compMatrix(state, parent.canvas) : IDENTITY_MATRIX;
    toOpen = multiplyMatrix(toOpen, invertMatrix(m));
    const recipe = levelRecipe(parent, index, { measure: measureText });
    const at = parent.layers.findIndex(l => l.id === comp.id);
    const place = (id: Id) => parent.layers.findIndex(l => l.id === id);
    const below = recipe.steps.filter(s => place(s.layer.id) < at);
    const above = recipe.steps.filter(s => place(s.layer.id) > at);
    under.unshift({ view: parent, recipe, steps: below, matrix: toOpen });
    over.push({ view: parent, recipe, steps: above, matrix: toOpen });
    const steps = [...below, '|', ...above].map(s =>
      typeof s === 'string' ? s : `${ref(s.layer)}${s.kind === 'comp' ? `.${s.inner.index}` : ''}`,
    );
    keys.unshift(`${index}:${toOpen.map(n => n.toFixed(4)).join(',')}:${steps.join(',')}`);
  }
  return { under, over, key: `${ref(doc.canvas)}|${ref(doc.stamps)}|${keys.join('/')}` };
}
