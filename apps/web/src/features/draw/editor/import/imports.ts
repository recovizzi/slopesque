// What a file pasted (Ctrl+V while the editor has the focus) or dropped on the editor becomes (openspec add-draw-app,
// « Importer, coller, déposer »; the profile's `imports`): a picture, a new image layer — pre-compressed (picture.ts),
// centred and as large as the canvas allows, chosen —; an animated one (a GIF, an animated WebP), an animated layer
// (anim/import.ts: the reduction window past the limits, its first picture when it can't be one); an SVG, a vector
// layer (svg.ts; « 3 éléments ignorés » said). The layers' limit refuses as any other
// addition does (its notice); a file refused (not an image, its format, unreadable) is said by the host.
import { IMAGE_ERRORS, unsupportedFormat } from '@slopesque/shared';
import type { OpResult } from '@slopesque/draw';
import { sniffFile } from '../../../../lib/image-file';
import { importAnimation } from '../anim/import';
import type { EditorStore } from '../store/store';
import type { EditorMessage } from '../types';
import { compressPicture, keptSide } from './picture';
import { addDrawing, addPicture } from './place';
import { ignoredLine, readSvg } from './svg';

export const IMPORT_ERRORS = {
  notImage: 'Ce fichier n’est pas une image.',
  noSvg: 'Les SVG ne s’importent pas ici.',
};

type Say = (m: EditorMessage) => void;

/** What became of a file: a layer added, the layers' limit reached (its notice shown), or refused (said). */
export type Imported = 'added' | 'full' | 'refused';

/** The new layer put in the document, chosen, or the limit's notice shown. */
function put(store: EditorStore, result: OpResult<{ layer: string }>, adding: 'image' | 'vector'): Imported {
  const ok = store.getState().apply(result, { select: result.ok ? [result.layer] : undefined, adding });
  return ok ? 'added' : 'full';
}

/** One file into the work: a new layer, or why not. */
export async function importFile(store: EditorStore, file: Blob, say: Say): Promise<Imported> {
  const { profile } = store.getState();
  const sniffed = await sniffFile(file);
  if (!sniffed) {
    say({ text: IMPORT_ERRORS.notImage, error: true });
    return 'refused';
  }
  if ('refused' in sniffed) {
    if (sniffed.refused !== 'SVG') {
      say({ text: unsupportedFormat(sniffed.refused), error: true });
      return 'refused';
    }
    if (!profile.imports.svg) {
      say({ text: IMPORT_ERRORS.noSvg, error: true });
      return 'refused';
    }
    const drawing = await readSvg(await file.text());
    if ('error' in drawing) {
      say({ text: drawing.error, error: true });
      return 'refused';
    }
    const added = put(store, addDrawing(store.getState().history.present, drawing, profile), 'vector');
    if (added === 'added' && drawing.ignored) say({ text: ignoredLine(drawing.ignored), error: false });
    return added;
  }
  if (sniffed.animated) {
    const animated = await importAnimation(store, file);
    if (animated === 'added' || animated === 'full') return animated;
    if (animated === 'cancelled') return 'refused';
  }
  const doc = store.getState().history.present;
  let kept;
  try {
    kept = await compressPicture(
      file,
      keptSide({ width: doc.canvas.width, height: doc.canvas.height }, profile.limits.side),
    );
  } catch {
    say({ text: IMAGE_ERRORS.unreadable, error: true }); // a HEIC, a TIFF: the browser can't draw it
    return 'refused';
  }
  const s = store.getState();
  s.addBlobs(new Map([[kept.id, kept.blob]]));
  return put(store, addPicture(s.history.present, kept, 0, profile), 'image');
}

/** Several files, one after the other; the first refused by the layers' limit stops the rest (its notice shown). */
export async function importFiles(store: EditorStore, files: readonly Blob[], say: Say) {
  for (const f of files) {
    if ((await importFile(store, f, say)) === 'full') return;
  }
}
