// A picture at Dessin's door (openspec add-draw-app, « Partir d'une image », « Importer, coller, déposer »): a file
// chosen, pasted or dropped, or the image a request brings (the viewer's pencil, Texte riche). Its format read from its
// bytes (lib/image-file.ts); a photo, a GIF and a WebP are taken, kept pre-compressed (the editor's
// import/picture.ts) — an animated one kept as its file when it stays animated (create.ts) —; an SVG is read as a
// drawing — vectors, never an image (the editor's import/svg.ts) —, its preview drawn from what was read.
import { IMAGE_ERRORS, unsupportedFormat } from '@slopesque/shared';
import { emptyDocument, toSvg, type Size } from '@slopesque/draw';
import { sniffFile } from '../../../lib/image-file';
import { addSvg, currentMeasure, ignoredLine, readSvg, type SvgDrawing } from '../editor';
import { DRAW_PROFILE } from './profile';

export interface Picture {
  blob: Blob;
  /** Its file's name (the project's name comes from it), null when it has none (pasted, sent by an app). */
  name: string | null;
  /** Its size upright (its EXIF orientation applied). */
  width: number;
  height: number;
  /** The angle it is shown at (the viewer's: a multiple of 90, or free), in degrees. */
  rotation: number;
  /** A GIF, an animated WebP or PNG: the creation window starts with « Animation » on. */
  animated: boolean;
  /** Its object URL, for the creation window's preview (revoked by `dropPicture`). */
  url: string;
  /** An SVG: its drawing (the project's first layer: a vector one). */
  vector: SvgDrawing | null;
}

export const PICTURE_ERRORS = { notImage: 'Ce fichier n’est pas une image.' };

/** The preview of an SVG's drawing: its vectors and texts written as an SVG (its pictures are not drawn). */
function drawingPreview(d: SvgDrawing): Blob {
  const blank = emptyDocument({ format: 'square', background: null, animated: false }, DRAW_PROFILE);
  const doc = { ...blank, canvas: { ...blank.canvas, width: d.width, height: d.height } };
  const lifted = { ...DRAW_PROFILE, limits: { ...DRAW_PROFILE.limits, layers: Infinity } }; // all its layers drawn
  const added = addSvg(doc, d, new Map(), lifted, currentMeasure());
  return new Blob([toSvg(added.ok ? added.doc : doc, {})], { type: 'image/svg+xml' });
}

/** « Ce SVG dépasse les 10 calques : il sera mixé en un seul. » (its layers counted before its pictures are read). */
const mixNote = (d: SvgDrawing) =>
  (d.items.length ? 1 : 0) + d.texts.length + d.images.length > DRAW_PROFILE.limits.layers
    ? `Ce SVG dépasse les ${DRAW_PROFILE.limits.layers} calques : il sera mixé en un seul.`
    : null;

/** An SVG read as a picture: its drawing; « 3 éléments ignorés » to say. */
async function readVector(blob: Blob, name: string | null): Promise<Read> {
  const vector = await readSvg(await blob.text());
  if ('error' in vector) return vector;
  const url = URL.createObjectURL(drawingPreview(vector));
  const { width, height } = vector;
  const picture = { blob, name, width, height, rotation: 0, animated: false, url, vector };
  return {
    picture,
    note: [mixNote(vector), vector.ignored ? ignoredLine(vector.ignored) : null].filter(Boolean).join(' · ') || null,
  };
}

type Read = { picture: Picture; note: string | null } | { error: string };

/** A file read as a picture (and a word to say about it), or why it can't be one. */
export async function readPicture(blob: Blob, name: string | null, rotation = 0): Promise<Read> {
  const sniffed = await sniffFile(blob);
  if (!sniffed) return { error: PICTURE_ERRORS.notImage };
  if ('refused' in sniffed)
    return sniffed.refused === 'SVG' ? readVector(blob, name) : { error: unsupportedFormat(sniffed.refused) };
  let size: Size;
  try {
    const bitmap = await createImageBitmap(blob);
    size = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
  } catch {
    return { error: IMAGE_ERRORS.unreadable }; // a HEIC, a TIFF: the browser can't draw it
  }
  const url = URL.createObjectURL(blob);
  return { picture: { blob, name, ...size, rotation, animated: sniffed.animated, url, vector: null }, note: null };
}

/** The picture let go (its preview's URL revoked). */
export const dropPicture = (p: Picture | null) => {
  if (p) URL.revokeObjectURL(p.url);
};
