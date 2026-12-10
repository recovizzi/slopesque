// An SVG with more layers than the work has room for (openspec add-draw-app, décision 40, « Importer, coller,
// déposer »): not refused, mixed into ONE layer on its way in. Its layers are made as usual (place-svg.ts, the layers'
// limit lifted) in a document of their own, planned and mixed by the model's rules (`planMix`: a compound vector when
// all is vector, else a picture rendered by the editor — texts have no outlines here, so they make a picture), and
// only the result enters the project: its pictures' assets dropped, their bytes never kept. One undo step.
import {
  applyRasterMix,
  applyVectorMix,
  mixSources,
  planMix,
  type DrawDocument,
  type EditorProfile,
  type Id,
} from '@slopesque/draw';
import { pictureAsset } from '../assets';
import type { DrawRenderer } from '../engine/render-types';
import { currentMeasure } from '../fonts/measure';
import type { DrawBlobs } from '../types';
import type { KeptImages } from './svg-images';
import { addSvg } from './place-svg';
import type { SvgDrawing } from './svg';

/** What the SVG needs: a layer for its paths, one for each of its texts and of its kept pictures. */
export const layersNeeded = (drawing: SvgDrawing, pictures: KeptImages) =>
  (drawing.items.length ? 1 : 0) + drawing.texts.length + pictures.kept.size;

/** The work an SVG enters: its document, its profile, and what renders a picture (null: none — a test). */
export interface MixInto {
  doc: DrawDocument;
  profile: EditorProfile;
  renderer: DrawRenderer | null;
  blobs: DrawBlobs;
}

/** The work with the SVG mixed in as one layer (`id`, the new blobs), or null when it can't be (the profile does not
 *  mix, no renderer for a picture, or no room for even one layer). */
export async function mixedSvg(
  into: MixInto,
  drawing: SvgDrawing,
  pictures: KeptImages,
): Promise<{ doc: DrawDocument; id: Id; blobs?: DrawBlobs } | null> {
  const { profile, doc: from } = into;
  if (from.layers.length >= profile.limits.layers) return null;
  const lifted = { ...profile, limits: { ...profile.limits, layers: Infinity } };
  const made = addSvg(from, drawing, pictures.kept, lifted, currentMeasure());
  if (!made.ok) return null;
  const plan = planMix(made.doc, made.layers, profile, { measure: currentMeasure() });
  let result: { doc: DrawDocument; id: Id | null };
  let blobs: DrawBlobs | undefined;
  if (plan.kind === 'vector') result = applyVectorMix(made.doc, made.layers, plan.layer);
  else if (plan.kind === 'raster') {
    if (!into.renderer) return null;
    const blobsOf = new Map([...into.blobs, ...pictures.blobs]); // the pictures are not in the project (yet)
    const rendered = await into.renderer.layers(mixSources(made.doc, made.layers), blobsOf, plan.box, {
      maxSide: profile.limits.side,
      type: 'auto',
    });
    const picture = await pictureAsset(rendered);
    result = applyRasterMix(made.doc, made.layers, { asset: picture.asset, box: plan.box });
    blobs = picture.blobs;
  } else return null;
  if (!result.id) return null;
  // the pictures were mixed away: their assets (and bytes) do not enter the project
  const assets = { ...result.doc.assets };
  for (const p of pictures.kept.values()) if (!(p.id in from.assets)) delete assets[p.id];
  return { doc: { ...result.doc, assets }, id: result.id, blobs };
}
