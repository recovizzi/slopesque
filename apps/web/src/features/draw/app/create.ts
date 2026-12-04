// A new project from the creation window's choice (openspec add-draw-app, « Nouveau projet : format, animation et
// fond »): the model's empty document — the format's size, « Libre » at the picture's own size (turned, 2048 at most),
// capped to 800 px for an animation — and the picture, pre-compressed, in it as its first layer: centred, as large as
// it can be without distortion, at its angle (the model's containImage).
import {
  addLayer,
  containImage,
  emptyDocument,
  freeSizeFor,
  makeImage,
  type DrawDocument,
  type EditorProfile,
  type FormatKey,
  type Rgba,
} from '@slopesque/draw';
import type { DrawBlobs } from '../editor';
import { compressPicture, keptSide, type Picture } from './picture';

export interface NewChoice {
  format: FormatKey;
  /** « Animation »: the frame strip on from the start. */
  animated: boolean;
  /** null: transparent. */
  background: Rgba | null;
}

/** The size « Libre » takes from a picture (its turned box), before the cap of the side allowed. */
const pictureSize = (p: Picture | null, profile: EditorProfile) =>
  p ? freeSizeFor(p, p.rotation, profile.limits.side) : undefined;

/** The empty document of a choice (its canvas is the window's preview and size line). */
export const blankFor = (c: NewChoice, picture: Picture | null, profile: EditorProfile): DrawDocument =>
  emptyDocument(
    { ...c, animated: c.animated && profile.animation !== null, size: pictureSize(picture, profile) },
    profile,
  );

/** The project's document and blobs: the choice's empty document, the picture in it (under the animated layer). */
export async function buildProject(
  c: NewChoice,
  picture: Picture | null,
  profile: EditorProfile,
): Promise<{ doc: DrawDocument; blobs: DrawBlobs }> {
  const doc = blankFor(c, picture, profile);
  if (!picture) return { doc, blobs: new Map() };
  const canvas = { width: doc.canvas.width, height: doc.canvas.height };
  const kept = await compressPicture(picture, keptSide(canvas, profile.limits.side));
  const withAsset: DrawDocument = { ...doc, assets: { ...doc.assets, [kept.id]: kept.asset } };
  const fit = containImage({ width: kept.asset.w, height: kept.asset.h }, canvas, picture.rotation);
  const layer = makeImage(
    withAsset,
    { asset: kept.id, w: kept.asset.w, h: kept.asset.h },
    { x: fit.x, y: fit.y, rotation: fit.rotation, scaleX: fit.scale, scaleY: fit.scale },
  );
  const added = addLayer(withAsset, layer, profile, 0);
  return added.ok ? { doc: added.doc, blobs: new Map([[kept.id, kept.blob]]) } : { doc, blobs: new Map() };
}
