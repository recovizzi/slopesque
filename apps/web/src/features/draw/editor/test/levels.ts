// Test helpers of the levels and the evolution: documents with compositions (compose, layers added inside one), an
// animation whose shape evolves, a counting text, and a 2D context that measures far from the estimate.
import {
  addLayer,
  compose,
  emptyDocument,
  framesOf,
  FULL_PROFILE,
  makeShape,
  makeText,
  type FontKey,
  startMotion,
  withinLevel,
  type DrawDocument,
  type Id,
  type LevelPath,
  type OpResult,
} from '@slopesque/draw';
import { animatedDoc } from './anim';
import { plus } from './docs';

const done = <T extends object>(r: OpResult<T>) => {
  if (!r.ok) throw new Error(`refused: ${r.refusal.kind}`);
  return r;
};

/** A still project of 800 × 600 (it can hold compositions) and `n` rectangles 100 × 50 centred at (100·i + 100, 100). */
export function smallRects(n: number): DrawDocument {
  let d = emptyDocument(
    { format: 'free', size: { width: 800, height: 600 }, background: null, animated: false },
    FULL_PROFILE,
  );
  for (let i = 0; i < n; i++)
    d = plus(d, makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100 * i + 100, y: 100 }));
  return d;
}

/** The layer `id` of the level at `path` made a composition; its id. */
export function composed(doc: DrawDocument, path: LevelPath, ids: readonly Id[]): { doc: DrawDocument; id: Id } {
  const r = done(withinLevel(doc, path, v => compose(v, ids, path, FULL_PROFILE), FULL_PROFILE));
  if (!r.id) throw new Error('nothing composed');
  return { doc: r.doc, id: r.id };
}

/** `n` rectangles added to the level at `path`. */
export function withShapes(doc: DrawDocument, path: LevelPath, n: number): DrawDocument {
  let d = doc;
  for (let i = 0; i < n; i++)
    d = done(
      withinLevel(
        d,
        path,
        v =>
          addLayer(
            v,
            makeShape(v, { shape: 'rect', w: 40, h: 20, strokeWidth: 1 }, { x: 50 + 10 * i, y: 50 }),
            FULL_PROFILE,
          ),
        FULL_PROFILE,
      ),
    ).doc;
  return d;
}

/** An animation of `n` frames with a rectangle (100 × 50 at (100, 100)) that evolves from the first frame to the last
 *  (two steps at the same state: a test moves one). */
export function evolving(n = 10): { doc: DrawDocument; id: Id; frames: Id[] } {
  let d = animatedDoc(n);
  const shape = makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  d = plus(d, shape);
  const frames = framesOf(d).map(f => f.id);
  const r = done(startMotion(d, shape.id, frames[0], frames[n - 1], 'linear', FULL_PROFILE));
  return { doc: r.doc, id: shape.id, frames };
}

/** « Score : 0 » in `font`, left-aligned, counting to « Score : 1000 » over 20 frames (a « Compteur » keeps its anchor
 *  by its measured width); its id. */
export function countingText(font: FontKey): { doc: DrawDocument; id: Id } {
  let doc = animatedDoc(20);
  const t = makeText(
    doc,
    { text: 'Score : 0', font, size: 40, weight: 400, italic: false, align: 'left' },
    { x: 200, y: 200 },
  );
  doc = plus(doc, t);
  const frames = doc.timeline!.frames.map(f => f.id);
  const r = done(startMotion(doc, t.id, frames[0], frames[19], 'linear', FULL_PROFILE));
  const motion = r.doc.layers.find(l => l.id === t.id)!.motion!;
  const end = motion.keys[1];
  if (end.pose.kind !== 'text') throw new Error('a text');
  const keys = [motion.keys[0], { ...end, pose: { ...end.pose, text: 'Score : 1000' } }];
  return {
    doc: { ...r.doc, layers: r.doc.layers.map(l => (l.id === t.id ? { ...l, motion: { ...motion, keys } } : l)) },
    id: t.id,
  };
}

/** An `OffscreenCanvas` whose 2D context gives each character 100 px at the measuring size: far from the estimate
 *  (`vi.stubGlobal('OffscreenCanvas', wideCanvas())`). */
export function wideCanvas() {
  const ctx = { font: '', measureText: (s: string) => ({ width: s.length * 100 }) };
  return class {
    getContext() {
      return ctx;
    }
  };
}
