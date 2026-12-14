// An SVG's drawing arriving in a work (openspec add-draw-app, « Importer, coller, déposer », « Un SVG avec un texte et
// une image »): its pictures as image layers at their place, then its paths as ONE vector layer (place.ts: as large as
// the canvas allows without distortion), then its texts as text layers — in that order, bottom to top —, all or none:
// the layers' limit refuses the whole drawing. A text takes its font, size, weight, slant, alignment and colour; its
// box is measured with its font so that the point it is anchored at stays where the file puts it (the baseline's
// start, middle or end); a picture is placed in its rectangle as `preserveAspectRatio` says (`slice` reads as
// `meet`: nothing is cropped). A matrix with a skew keeps its rotation and scales (the model has no skew).
import {
  addLayer,
  decomposeMatrix,
  makeImage,
  makeText,
  multiplyMatrix,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type Matrix,
  type OpResult,
  type TextMeasure,
} from '@slopesque/draw';
import type { KeptPicture } from '../../../../lib/keep-picture';
import { addDrawing } from './place';
import type { SvgDrawing, SvgImage, SvgText } from './svg';

type Added = OpResult<{ layers: Id[] }>;

/** `matrix` seen from the canvas: the drawing at scale `k`, its centre on the canvas's. */
const onCanvas = (doc: DrawDocument, drawing: SvgDrawing, matrix: Matrix): Matrix => {
  const k = Math.min(doc.canvas.width / drawing.width, doc.canvas.height / drawing.height);
  return multiplyMatrix([k, 0, 0, k, doc.canvas.width / 2, doc.canvas.height / 2], matrix);
};

/** A text as a layer: its box (measured) centred where the anchor puts it, the matrix decomposed. */
function textLayer(doc: DrawDocument, drawing: SvgDrawing, t: SvgText, measure: TextMeasure) {
  const { text, font, size, weight, italic, align } = t;
  const probe = { ...makeText(doc, { text, font, size, weight, italic, align }, { x: 0, y: 0 }), fill: t.fill };
  const box = measure(probe);
  // the box's centre from the anchor: along the line by the alignment, down from the top (the baseline sits ~0.9 em
  // under it)
  const centre = {
    x: t.x + (align === 'left' ? box.w / 2 : align === 'right' ? -box.w / 2 : 0),
    y: t.y - 0.9 * size + box.h / 2,
  };
  const m = multiplyMatrix(onCanvas(doc, drawing, t.matrix), [1, 0, 0, 1, centre.x, centre.y]);
  const placed = decomposeMatrix(m);
  // a uniform scale is the size (« 24 » in the options bar reads as drawn), within the model's range
  const uniform = Math.abs(placed.scaleX - placed.scaleY) < 1e-3 * placed.scaleX;
  const folded = size * placed.scaleX;
  const fold = uniform && folded >= 1 && folded <= 2000;
  return {
    ...probe,
    size: fold ? folded : size,
    t: fold ? { ...placed, scaleX: 1, scaleY: 1 } : placed,
  };
}

/** A picture as a layer: in its rectangle, the matrix decomposed (its ratio free only when it is stretched). */
function imageLayer(doc: DrawDocument, drawing: SvgDrawing, i: SvgImage, kept: KeptPicture) {
  const { w, h } = kept.asset;
  const rect = {
    w: i.width ?? (i.height ? (i.height * w) / h : w),
    h: i.height ?? (i.width ? (i.width * h) / w : h),
  };
  const s = i.stretch ? null : Math.min(rect.w / w, rect.h / h);
  const [dw, dh] = s === null ? [rect.w, rect.h] : [w * s, h * s];
  const [ox, oy] = [(rect.w - dw) * i.align.x, (rect.h - dh) * i.align.y];
  const local: Matrix = [dw / w, 0, 0, dh / h, i.x + ox + dw / 2, i.y + oy + dh / 2];
  const t = decomposeMatrix(multiplyMatrix(onCanvas(doc, drawing, i.matrix), local), !i.stretch);
  const layer = makeImage(doc, { asset: kept.id, w, h }, { ...t });
  return { ...layer, opacity: i.opacity };
}

/** The document with the drawing in it as new layers (`kept`: its pictures, by what `keepImages` kept), from `index`
 *  (default: on top); the new layers' ids bottom to top, or the refusal of the first that could not be added. */
export function addSvg(
  doc: DrawDocument,
  drawing: SvgDrawing,
  kept: ReadonlyMap<SvgImage, KeptPicture>,
  profile: EditorProfile,
  measure: TextMeasure,
  index?: number,
): Added {
  const assets = { ...doc.assets };
  for (const p of kept.values()) assets[p.id] = p.asset;
  let current: DrawDocument = { ...doc, assets };
  const layers: Id[] = [];
  const add = (made: OpResult<{ layer: Id }> | ReturnType<typeof addLayer>, id: Id): Added | null => {
    if (!made.ok) return made;
    current = made.doc;
    layers.push(id);
    return null;
  };
  const at = () => (index === undefined ? undefined : index + layers.length);
  for (const i of drawing.images) {
    const p = kept.get(i);
    if (!p) continue;
    const layer = imageLayer(current, drawing, i, p);
    const refused = add(addLayer(current, layer, profile, at()), layer.id);
    if (refused) return refused;
  }
  if (drawing.items.length) {
    const vector = addDrawing(current, drawing, profile, at());
    const refused = add(vector, vector.ok ? vector.layer : '');
    if (refused) return refused;
  }
  for (const t of drawing.texts) {
    const layer = textLayer(current, drawing, t, measure);
    const refused = add(addLayer(current, layer, profile, at()), layer.id);
    if (refused) return refused;
  }
  return { ok: true, doc: current, layers };
}
