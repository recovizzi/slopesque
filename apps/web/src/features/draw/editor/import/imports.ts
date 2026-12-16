// What a file pasted (Ctrl+V while the editor has the focus) or dropped on the editor becomes (openspec add-draw-app,
// « Importer, coller, déposer »; the profile's `imports`; add-book-app « Insérer »): a picture, a new image layer —
// pre-compressed (lib/keep-picture.ts), centred and as large as the canvas allows (inserted: as its `PictureFit`
// says), chosen —; an animated one (a GIF, an animated WebP), an animated layer (anim/import.ts: the reduction window
// past the limits, its first picture when it can't be one, or in a profile without animation); an SVG, a vector layer
// with its texts and its pictures as layers of their own (svg.ts, place-svg.ts; « 3 éléments ignorés » said). The layers' limit refuses as any other addition does (its
// notice), and so does the project's weight (the store's `apply` with `budget`: « Ce projet dépasse 40 Mo. »); a file
// refused (not an image, its format, unreadable) is said by the host.
import { IMAGE_ERRORS, unsupportedFormat } from '@slopesque/shared';
import type { OpResult, PictureFit } from '@slopesque/draw';
import { sniffFile } from '../../../../lib/image-file';
import { importAnimation } from '../anim/import';
import type { EditorStore } from '../store/state';
import type { DrawBlobs, EditorMessage } from '../types';
import { placeRaster, placeSvg } from './place-file';
import { ignoredLine, readSvg } from './svg';
import { frameDoc } from '../store/levels';

/** « Ce SVG dépassait les 10 calques : il est mixé en un seul. », then what was left out. */
const mixedLine = (limit: number, ignored: number) =>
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
  const select = result.ok ? result.layers : undefined;
  return store.getState().apply(result, { select, adding, onScope: true, blobs, budget: true }) ? 'added' : 'full';
}

/** One file into the work: a new layer, or why not; a picture placed as `fit` says (an SVG's drawing keeps its own
 *  placement). */
async function importFile(store: EditorStore, file: Blob, say: Say, fit: PictureFit): Promise<Imported> {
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
    const placed = await placeSvg(
      () => frameDoc(store.getState()),
      drawing,
      profile,
      // more layers than the room: mixed into one (the work, if it is full, is refused below as any picture is)
      () => ({ renderer: store.getState().renderer, blobs: store.getState().blobs }),
    );
    const done = put(store, placed.result, 'vector', placed.blobs);
    if (done === 'added' && placed.mixed) say({ text: mixedLine(profile.limits.layers, placed.ignored), error: false });
    else if (done === 'added' && placed.ignored) say({ text: ignoredLine(placed.ignored), error: false });
    return done;
  }
  if (sniffed.animated) {
    const animated = await importAnimation(store, file);
    if (animated === 'added' || animated === 'full') return animated;
    if (animated === 'cancelled') return 'refused';
  }
  let placed;
  try {
    placed = await placeRaster(() => frameDoc(store.getState()), file, 0, profile, { fit });
  } catch {
    say({ text: IMAGE_ERRORS.unreadable, error: true }); // a HEIC, a TIFF: the browser can't draw it
    return 'refused';
  }
  return put(store, placed.result, 'image', placed.blobs);
}

/** Several files, one after the other; the first refused by the layers' limit stops the rest (its notice shown). A
 *  picture is placed as `fit` says: by default as large as the canvas allows (a paste, a drop). */
export async function importFiles(store: EditorStore, files: readonly Blob[], say: Say, fit: PictureFit = 'contain') {
  for (const f of files) {
    if ((await importFile(store, f, say, fit)) === 'full') return;
  }
}
