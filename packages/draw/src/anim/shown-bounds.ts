// The box of what a level shows over its whole time (add-draw-app « Libre » recadré sur le contenu; add-draw-motion
// « un export montre exactement ce que la lecture montre »): each frame's layers as that frame shows them — an
// evolving layer at its state there, a composition holding its own frame's layers — so that the export's box and
// « Libre »'s growth hold a layer wherever its evolution takes it.
import { contentBounds, estimateText, unionRects, type TextMeasure } from '../geometry/bounds.js';
import { compView } from '../levels/lens.js';
import type { DrawDocument, Layer, Rect } from '../types.js';
import { compFrameAt } from './comp-time.js';
import { frameView } from './frame-edit.js';
import { byMeasure, type MotionOptions } from './motion.js';

/** Whether a layer, or a layer inside it at any depth, evolves. */
const evolves = (l: Layer): boolean => !!l.motion || (l.kind === 'comp' && l.layers.some(evolves));

/** The layers of level `view` as frame `index` shows them (null: a still level's only picture). */
function shownLayers(view: DrawDocument, index: number | null, o: MotionOptions): readonly Layer[] {
  return frameView(view, index, o).layers.map(l =>
    l.kind === 'comp' && l.layers.some(evolves)
      ? { ...l, layers: [...shownLayers(compView(view, l), compFrameAt(view, l, index), o)] }
      : l,
  );
}

const boxes = byMeasure<DrawDocument, Rect | null>();

/** The box of everything shown on any frame (layers not hidden, compositions by their content), in whole pixels
 *  outward; null when nothing is drawn (memoised: the same measure and document, the same box). Nothing evolving:
 *  `contentBounds`. */
export function shownBounds(doc: DrawDocument, measure: TextMeasure = estimateText): Rect | null {
  if (!doc.layers.some(evolves)) return contentBounds(doc, measure);
  return boxes(measure, doc, () => {
    const indices = doc.timeline ? doc.timeline.frames.map((_, i) => i) : [null];
    return unionRects(
      indices.map(i => contentBounds({ ...doc, layers: [...shownLayers(doc, i, { measure })] }, measure)),
    );
  });
}
