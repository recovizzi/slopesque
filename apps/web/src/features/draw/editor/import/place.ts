// A picture or a drawing arriving in a work (openspec add-draw-app, « Importer, coller, déposer », « Nouveau
// projet »; add-book-app « Insérer »): a new layer, centred, as large as the canvas allows without distortion (a
// picture inserted: covering it, or a third of it — `PictureFit`) — a picture at the angle it was viewed at (an image
// layer over its kept bytes), an SVG's drawing as one vector layer (its points scaled: the layer at scale 1, so the
// Points tool and the stroke widths read as they show). Refused past the profile's layers.
import {
  addLayer,
  fitImage,
  makeImage,
  makeVector,
  transformSubpaths,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type OpResult,
  type Path,
  type PictureFit,
} from '@slopesque/draw';
import type { KeptPicture } from '../../../../lib/keep-picture';
import type { SvgDrawing } from './svg';

const sizeOf = (doc: DrawDocument) => ({ width: doc.canvas.width, height: doc.canvas.height });

/** The document with `kept` in it as a new image layer at `index` (default: on top), its asset noted, placed as `fit`
 *  says (default: as large as the canvas allows). */
export function addPicture(
  doc: DrawDocument,
  kept: KeptPicture,
  rotation: number,
  profile: EditorProfile,
  index?: number,
  how: PictureFit = 'contain',
): OpResult<{ layer: Id }> {
  const withAsset: DrawDocument = { ...doc, assets: { ...doc.assets, [kept.id]: kept.asset } };
  const fit = fitImage({ width: kept.asset.w, height: kept.asset.h }, sizeOf(doc), rotation, how);
  const layer = makeImage(
    withAsset,
    { asset: kept.id, w: kept.asset.w, h: kept.asset.h },
    { x: fit.x, y: fit.y, rotation: fit.rotation, scaleX: fit.scale, scaleY: fit.scale },
  );
  const added = addLayer(withAsset, layer, profile, index);
  return added.ok ? { ...added, layer: layer.id } : added;
}

/** Paths scaled by `k` around their origin, their strokes' widths too. */
const scalePaths = (items: readonly Path[], k: number): Path[] =>
  items.map(p => ({
    ...p,
    subpaths: transformSubpaths(p.subpaths, [k, 0, 0, k, 0, 0]),
    stroke: p.stroke && { ...p.stroke, width: p.stroke.width * k },
  }));

/** The document with an SVG's drawing in it as a new vector layer at `index` (default: on top). */
export function addDrawing(
  doc: DrawDocument,
  drawing: SvgDrawing,
  profile: EditorProfile,
  index?: number,
): OpResult<{ layer: Id }> {
  const { width, height } = sizeOf(doc);
  const k = Math.min(width / drawing.width, height / drawing.height);
  const layer = makeVector(doc, Math.abs(k - 1) < 1e-9 ? drawing.items : scalePaths(drawing.items, k), {
    x: width / 2,
    y: height / 2,
  });
  const added = addLayer(doc, layer, profile, index);
  return added.ok ? { ...added, layer: layer.id } : added;
}
