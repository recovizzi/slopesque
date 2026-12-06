// What a file pasted (Ctrl+V while the editor has the focus) or dropped on the editor becomes (openspec add-draw-app,
// « Importer, coller, déposer »; the profile's `imports`): a picture, a new image layer — pre-compressed (picture.ts),
// centred and as large as the canvas allows, chosen —; an animated one (a GIF, an animated WebP), an animated layer
// (anim/import.ts: the reduction window past the limits, its first picture when it can't be one); an SVG, a vector
// layer with its texts and its pictures as layers of their own (svg.ts, place-svg.ts; « 3 éléments ignorés » said). The
// layers' limit refuses as any other addition does (its notice), and so does the project's weight (budget.ts: « Ce
// projet dépasse 40 Mo. »); a file refused (not an image, its format, unreadable) is said by the host.
import { IMAGE_ERRORS, unsupportedFormat } from '@slopesque/shared';
import type { OpResult } from '@slopesque/draw';
import { sniffFile } from '../../../../lib/image-file';
import { importAnimation } from '../anim/import';
import type { EditorStore } from '../store/store';
import type { DrawBlobs, EditorMessage } from '../types';
import { withinBudget } from './budget';
import { measureText } from '../fonts/measure';
import { compressPicture, keptSide } from './picture';
import { addPicture } from './place';
import { addSvg } from './place-svg';
import { layersNeeded, mixedSvg } from './svg-mix';
import { ignoredLine, readSvg } from './svg';
import { keepImages } from './svg-images';
import { frameDoc } from '../store/levels';

/** « Ce SVG dépassait les 10 calques : il est mixé en un seul. », then what was left out. */
export const mixedLine = (limit: number, ignored: number) =>
  `Ce SVG dépassait les ${limit} calques : il est mixé en un seul.${ignored ? ` (${ignoredLine(ignored)})` : ''}`;

export const IMPORT_ERRORS = {
  notImage: 'Ce fichier n’est pas une image.',
  noSvg: 'Les SVG ne s’importent pas ici.',
};

type Say = (m: EditorMessage) => void;

/** What became of a file: a layer added, the layers' limit reached (its notice shown), or refused (said). */
export type Imported = 'added' | 'full' | 'refused';

/** The new layer put in the document (its new `blobs` kept with it), chosen, or the limit's notice shown — the
 *  layers' limit, or the project's weight: checked before anything enters the project. */
function put(
  store: EditorStore,
  result: OpResult<{ layers: string[] }>,
  adding: 'image' | 'vector',
  blobs?: DrawBlobs,
): Imported {
  if (result.ok && !withinBudget(store, result.doc, blobs)) return 'full';
  const s = store.getState();
  if (result.ok && blobs) s.addBlobs(blobs); // before the document that references them
  return s.apply(result, { select: result.ok ? result.layers : undefined, adding, onScope: true }) ? 'added' : 'full';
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
    const { width, height } = frameDoc(store.getState()).canvas;
    const pictures = await keepImages(drawing.images, { width, height }, profile.limits.side, Infinity);
    const doc = frameDoc(store.getState());
    const ignored = drawing.ignored + pictures.skipped;
    if (layersNeeded(drawing, pictures) > profile.limits.layers - doc.layers.length) {
      // more layers than the room: mixed into one (the work, if it is full, is refused below as any picture is)
      const s = store.getState();
      const mixed = await mixedSvg({ doc, profile, renderer: s.renderer, blobs: s.blobs }, drawing, pictures);
      if (mixed && frameDoc(store.getState()) === doc) {
        const done = put(store, { ok: true, doc: mixed.doc, layers: [mixed.id] }, 'vector', mixed.blobs);
        if (done === 'added') say({ text: mixedLine(profile.limits.layers, ignored), error: false });
        return done;
      }
    }
    const added = put(store, addSvg(doc, drawing, pictures.kept, profile, measureText), 'vector', pictures.blobs);
    if (added === 'added' && ignored) say({ text: ignoredLine(ignored), error: false });
    return added;
  }
  if (sniffed.animated) {
    const animated = await importAnimation(store, file);
    if (animated === 'added' || animated === 'full') return animated;
    if (animated === 'cancelled') return 'refused';
  }
  const doc = frameDoc(store.getState());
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
  const added = addPicture(frameDoc(store.getState()), kept, 0, profile);
  return put(store, added.ok ? { ...added, layers: [added.layer] } : added, 'image', new Map([[kept.id, kept.blob]]));
}

/** Several files, one after the other; the first refused by the layers' limit stops the rest (its notice shown). */
export async function importFiles(store: EditorStore, files: readonly Blob[], say: Say) {
  for (const f of files) {
    if ((await importFile(store, f, say)) === 'full') return;
  }
}
