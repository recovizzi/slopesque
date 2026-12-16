// A file's picture or drawing put into a document, once for both ways a file arrives: pasted or dropped on the open
// editor (imports.ts) and chosen in the creation window (app/create.ts). An SVG: its pictures kept, then its layers
// added, or mixed into one when the work has not the room (spec « Importer », décision 40); a picture: pre-compressed
// (lib/keep-picture.ts), centred and as large as the canvas allows, at its angle.
import type { DrawDocument, EditorProfile, Id, OpResult, PictureFit } from '@slopesque/draw';
import type { DrawRenderer } from '../engine/render-types';
import { currentMeasure } from '../fonts/measure';
import type { DrawBlobs } from '../types';
import { compressPicture, keptSide } from '../../../../lib/keep-picture';
import { addPicture } from './place';
import { addSvg } from './place-svg';
import type { SvgDrawing } from './svg';
import { keepImages } from './svg-images';
import { layersNeeded, mixedSvg } from './svg-mix';

/** What mixing an SVG draws with: a renderer (null: none, a mix that needs a picture is not made), the work's blobs and,
 *  once it is over, how to let the renderer go. */
export interface MixEnv {
  renderer: DrawRenderer | null;
  blobs: DrawBlobs;
  release?(): void;
}

/** Where the layers go and how the room is counted: `index`, their place in the work (default: on top); `taken`, how
 *  many layers of the work take room from them (default: all of them; a new project's blank animated layer is not
 *  counted); `fit`, how a picture takes the canvas (default: as large as it allows). */
export interface PlaceOptions {
  index?: number;
  taken?: number;
  fit?: PictureFit;
}

/** What was put: the result on the work (its new layers, or the refusal), the blobs that come with it, whether the
 *  drawing was mixed into one layer, and how many of its elements were left out. */
export interface Placed {
  result: OpResult<{ layers: Id[] }>;
  blobs: DrawBlobs | undefined;
  mixed: boolean;
  ignored: number;
}

/** The SVG `drawing` in the work `current()` gives (read again once its pictures are kept: the work may have
 *  changed meanwhile). `env` is made only when the layers must be mixed. */
export async function placeSvg(
  current: () => DrawDocument,
  drawing: SvgDrawing,
  profile: EditorProfile,
  env: () => MixEnv,
  o: PlaceOptions = {},
): Promise<Placed> {
  const { width, height } = current().canvas;
  const pictures = await keepImages(drawing.images, { width, height }, profile.limits.side, Infinity);
  const doc = current();
  const ignored = drawing.ignored + pictures.skipped;
  if (layersNeeded(drawing, pictures) > profile.limits.layers - (o.taken ?? doc.layers.length)) {
    const mix = env();
    try {
      const mixed = await mixedSvg({ doc, profile, renderer: mix.renderer, blobs: mix.blobs }, drawing, pictures);
      if (mixed && current() === doc)
        return { result: { ok: true, doc: mixed.doc, layers: [mixed.id] }, blobs: mixed.blobs, mixed: true, ignored };
    } finally {
      mix.release?.();
    }
  }
  return {
    result: addSvg(doc, drawing, pictures.kept, profile, currentMeasure(), o.index),
    blobs: pictures.blobs,
    mixed: false,
    ignored,
  };
}

/** The picture `file` in the work `current()` gives, at `rotation`; rejects when the browser can't draw it. */
export async function placeRaster(
  current: () => DrawDocument,
  file: Blob,
  rotation: number,
  profile: EditorProfile,
  o: PlaceOptions = {},
): Promise<{ result: OpResult<{ layers: Id[] }>; blobs: DrawBlobs }> {
  const { width, height } = current().canvas;
  const kept = await compressPicture(file, keptSide({ width, height }, profile.limits.side));
  const added = addPicture(current(), kept, rotation, profile, o.index, o.fit);
  return { result: added.ok ? { ...added, layers: [added.layer] } : added, blobs: new Map([[kept.id, kept.blob]]) };
}
