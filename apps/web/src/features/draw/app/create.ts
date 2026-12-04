// A new project from the creation window's choice (openspec add-draw-app, « Nouveau projet : format, animation et
// fond »): the model's empty document — the format's size, « Libre » at the picture's own size (turned, 2048 at most),
// capped to 800 px for an animation — and the picture, pre-compressed, in it as its first layer: centred, as large as
// it can be without distortion, at its angle (the editor's import/place.ts) —; an SVG's drawing as a vector layer;
// an animated picture (« Animation » left on, add-draw-app 4.5) as an animated layer over its file, admitted or
// reduced first: the project's timeline is the file's.
import {
  emptyDocument,
  freeSizeFor,
  type DrawDocument,
  type EditorProfile,
  type FormatKey,
  type Rgba,
} from '@slopesque/draw';
import {
  addDrawing,
  addPicture,
  animatedSource,
  compressPicture,
  keptSide,
  placeAnimation,
  type Admitted,
  type DrawBlobs,
  type ReadAnimation,
} from '../editor';
import type { Picture } from './picture';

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
  animation?: { read: ReadAnimation; admitted: Admitted },
): Promise<{ doc: DrawDocument; blobs: DrawBlobs }> {
  const doc = blankFor(c, picture, profile);
  if (picture && animation) {
    // the animation's canvas (800 px at most), still until the file's layer brings its timeline
    const still = { ...doc, timeline: null, layers: [] };
    const src = await animatedSource(animation.read, animation.admitted);
    const placed = placeAnimation(still, src, picture.rotation, profile);
    if (placed.ok) return { doc: placed.doc, blobs: new Map([[src.asset.id, animation.read.file]]) };
  }
  if (!picture) return { doc, blobs: new Map() };
  if (picture.vector) {
    const added = addDrawing(doc, picture.vector, profile, 0);
    return { doc: added.ok ? added.doc : doc, blobs: new Map() };
  }
  const canvas = { width: doc.canvas.width, height: doc.canvas.height };
  const kept = await compressPicture(picture.blob, keptSide(canvas, profile.limits.side));
  const added = addPicture(doc, kept, picture.rotation, profile, 0);
  return added.ok ? { doc: added.doc, blobs: new Map([[kept.id, kept.blob]]) } : { doc, blobs: new Map() };
}
