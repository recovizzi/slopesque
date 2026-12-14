// Test helpers of the PDF writer (excluded from the build): real JPEGs of a given size (one flat colour: quick to
// encode), a writer whose chunks are kept, and the joined bytes.
import jpeg from 'jpeg-js';
import { pdfWriter, type PdfInfo, type PdfWriter } from './writer.js';

/** A real baseline JPEG, `w` × `h`, of one colour. */
export function flatJpeg(w: number, h: number, rgb: readonly [number, number, number] = [200, 120, 60]): Uint8Array {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < data.length; i += 4) data.set([...rgb, 255], i);
  return new Uint8Array(jpeg.encode({ width: w, height: h, data }, 90).data);
}

export const INFO: PdfInfo = {
  title: 'Pipo le petit nuage « 雲 » 🌧',
  author: 'Léa',
  lang: 'fr',
  created: new Date('2026-12-14T10:11:12Z'),
  producer: 'Ma Petite Histoire',
  id: 'ab12'.repeat(8),
};

/** A writer that keeps every chunk it is given. */
export function keptWriter(info: PdfInfo = INFO): { writer: PdfWriter; chunks: Uint8Array[]; bytes(): Uint8Array } {
  const chunks: Uint8Array[] = [];
  const writer = pdfWriter(c => chunks.push(c), info);
  return {
    writer,
    chunks,
    bytes() {
      const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      let at = 0;
      for (const c of chunks) {
        out.set(c, at);
        at += c.length;
      }
      return out;
    },
  };
}
