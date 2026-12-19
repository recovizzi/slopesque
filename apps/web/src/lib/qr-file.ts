// The code QR as a file (book-publish « Télécharger et copier le QR code »): exactly the modules given (lib/qr.ts: the
// code shown), its quiet zone of QR_MARGIN modules, dark on light in the colours given (the code shown's: the file is
// read out of the panel, so they are written in it). A picture: an integer number of pixels per module (sharp, printed
// too), its side at least QR_FILE_PX; drawn by its owner on a canvas from `qrRaster` and `qrRuns`. A vector: one SVG
// path on its ground, nothing embedded, at the picture's size.
import { QR_MARGIN, qrPath } from './qr';

/** The two colours of the file, as CSS writes them (`rgb(0, 0, 0)`). */
export interface QrColours {
  dark: string;
  light: string;
}

/** The least side of a picture of the code, in pixels. */
export const QR_FILE_PX = 1024;

/** A picture's plan for a grid of `count` modules a side: its side in modules (the margin counted), the pixels of a
 *  module (a whole number) and its side in pixels (at least `least`). */
export function qrRaster(count: number, least = QR_FILE_PX) {
  const side = count + 2 * QR_MARGIN;
  const scale = Math.ceil(least / side);
  return { side, scale, px: side * scale };
}

const attribute = (value: string) => value.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** The code as an SVG file's text: its ground, then its dark modules as one path, moved in by the margin. */
export function qrSvg(modules: readonly (readonly boolean[])[], colours: QrColours): string {
  const { side, px } = qrRaster(modules.length);
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${px}" height="${px}" shape-rendering="crispEdges">` +
    `<rect width="${side}" height="${side}" fill="${attribute(colours.light)}"/>` +
    `<path transform="translate(${QR_MARGIN} ${QR_MARGIN})" fill="${attribute(colours.dark)}" d="${qrPath(modules)}"/>` +
    '</svg>\n'
  );
}
