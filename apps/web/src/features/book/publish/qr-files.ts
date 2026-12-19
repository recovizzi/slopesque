// The book's QR code as a file and in the clipboard (book-publish « Télécharger et copier le QR code »): the code shown
// — its text, its level, its colours read from the code drawn (qr-code.css: black on white in both themes) — as PNG
// or JPG (an OffscreenCanvas on lib/qr-file.ts's plan: whole pixels per module, no smoothing; the JPG on its white
// ground) or SVG (lib/qr-file.ts); saved by the share block's hidden link, named after the book (`<slug>-qr.<ext>`);
// copied as a PNG, the clipboard asked within the gesture itself with the PNG to come (as the viewer copies a
// picture), said, or refused with the download proposed instead.
import { useStore } from '../../../app/store';
import { loadQr, QR_MARGIN, qrModules, qrRuns, type QrLevel } from '../../../lib/qr';
import { qrRaster, qrSvg, type QrColours } from '../../../lib/qr-file';
import { saveAs } from '../../../lib/save-file';
import { QR_WORDS } from './words';

export type QrFormat = 'png' | 'jpg' | 'svg';

/** The formats offered, in order, as the menus name them. */
export const QR_FORMATS: readonly { format: QrFormat; label: string }[] = [
  { format: 'png', label: 'PNG' },
  { format: 'jpg', label: 'JPG' },
  { format: 'svg', label: 'SVG (sans perte)' },
];

const TYPES: Record<QrFormat, string> = { png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const JPG_QUALITY = 0.95;

/** The code shown: its text, its level, and the element that holds its drawing (its colours are read there). */
export interface QrSource {
  text: string;
  level: QrLevel;
  drawn: Element | null;
}

/** The code is not drawn yet (its library still loading, or nothing to draw). */
class NotReady extends Error {}

/** The colours of the code drawn — its ground's and its modules' fill as the browser computes them —; null before
 *  its modules are drawn. */
export function drawnColours(drawn: Element | null): QrColours | null {
  const ground = drawn?.querySelector('svg rect'),
    modules = drawn?.querySelector('svg path');
  if (!ground || !modules) return null;
  const light = getComputedStyle(ground).fill,
    dark = getComputedStyle(modules).fill;
  return light && dark && light !== 'none' && dark !== 'none' ? { dark, light } : null;
}

/** The code as a PNG or a JPG: its ground, then each run of dark modules, in whole pixels. */
async function picture(modules: boolean[][], colours: QrColours, format: 'png' | 'jpg') {
  const { scale, px } = qrRaster(modules.length);
  const canvas = new OffscreenCanvas(px, px);
  const g = canvas.getContext('2d');
  if (!g) throw new Error('no 2d context');
  g.imageSmoothingEnabled = false;
  g.fillStyle = colours.light;
  g.fillRect(0, 0, px, px);
  g.fillStyle = colours.dark;
  for (const { x, y, w } of qrRuns(modules))
    g.fillRect((x + QR_MARGIN) * scale, (y + QR_MARGIN) * scale, w * scale, scale);
  return canvas.convertToBlob(format === 'jpg' ? { type: TYPES.jpg, quality: JPG_QUALITY } : { type: TYPES.png });
}

/** The code's file in `format`. Its colours are read at once (in the caller's gesture); rejects with NotReady while
 *  the code is not drawn. */
export async function qrFile(source: QrSource, format: QrFormat): Promise<Blob> {
  const colours = drawnColours(source.drawn);
  await loadQr();
  const modules = qrModules(source.text, source.level);
  if (!colours || !modules) throw new NotReady();
  if (format === 'svg') return new Blob([qrSvg(modules, colours)], { type: TYPES.svg });
  return picture(modules, colours, format);
}

/** The file's name: the book's (its slug), then `-qr` and the format. */
export const qrFileName = (book: string, format: QrFormat) => `${book}-qr.${format}`;

const failure = (e: unknown) => (e instanceof NotReady ? QR_WORDS.notReady : QR_WORDS.notSaved);

/** Saves the code as `format` through the hidden link `link`, named after the book `book`; a failure said. */
export async function saveQr(source: QrSource, format: QrFormat, book: string, link: HTMLAnchorElement | null) {
  try {
    const blob = await qrFile(source, format);
    if (!link) throw new Error('no link');
    saveAs(link, blob, qrFileName(book, format));
  } catch (e) {
    useStore.getState().fail(failure(e));
  }
}

/** Copies the code as a PNG: the clipboard asked at once, with the PNG to come; « QR code copié », or why not with the
 *  download proposed instead. */
export async function copyQr(source: QrSource) {
  const st = useStore.getState();
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) return st.fail(QR_WORDS.noCopy);
  const png = qrFile(source, 'png');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    st.toast(QR_WORDS.copied);
  } catch {
    const unmade = await png.then(
      () => false,
      (e: unknown) => e instanceof NotReady,
    );
    st.fail(unmade ? QR_WORDS.notReady : QR_WORDS.refused);
  }
}
