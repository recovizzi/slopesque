// The streaming PDF writer (spec D-14, T-260, T-261, T-263, T-264): a PDF of pictures, one or more JPEGs a page
// passed through as they are (`/DCTDecode`, never decoded), each page at its exact size in points with its boxes —
// `MediaBox ⊇ BleedBox ⊇ TrimBox` —, flat sRGB colours under them (a cover's spine), optional marks drawn as thin
// lines, and an sRGB profile declared as the output
// intent (no PDF/X conformance claimed, no CMYK). Written as it goes: every byte goes to the sink as soon as it is
// made, a page's pictures straight from the caller's arrays, so a page is let go before the next is rendered; only
// the objects' offsets and the pages' numbers are kept until the end (the page tree, the cross-reference table).
// Millimetres in, from the top left corner, as the book measures; points out, from the bottom left, as PDF does.
import type { Rect, Size } from '../geometry.js';
import { srgbProfile, SRGB_PROFILE_NAME } from './icc.js';
import { jpegInfo } from './jpeg.js';
import { PT_PER_MM } from '../units.js';

export interface PdfInfo {
  title: string;
  author: string;
  /** The document's language (`fr`, `en`). */
  lang: string;
  created: Date;
  producer: string;
  /** The file's identifier, hexadecimal (the book's build hash); null: none. */
  id: string | null;
}

/** A JPEG placed on the page (its box in millimetres: it fills it), only what falls in `clip` drawn (none: all). */
export interface PdfImage {
  jpeg: Uint8Array;
  box: Rect;
  clip?: Rect;
}

/** A rectangle of one colour (`#rrggbb`, sRGB), in millimetres. */
export interface PdfFill {
  box: Rect;
  color: string;
}

/** A thin line (a trim mark, a fold mark), in millimetres. */
export interface PdfLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PdfPage {
  /** The whole page: the MediaBox. */
  size: Size;
  /** The finished page and its bleed (null: the whole page; no bleed box). */
  bleed: Rect | null;
  trim: Rect | null;
  /** Drawn first, in this order (none: nothing under the pictures). */
  fills?: PdfFill[];
  /** Drawn in this order. */
  images: PdfImage[];
  marks: PdfLine[];
}

/** Where the bytes go, in order. */
export type PdfSink = (chunk: Uint8Array) => void;

export interface PdfWriter {
  /** Writes a page; the caller may let its JPEGs go when it returns. */
  addPage(page: PdfPage): void;
  /** Writes the page tree, the cross-reference table and the trailer: the file is whole. */
  end(): void;
  readonly pageCount: number;
  readonly byteCount: number;
}

export class PdfError extends Error {}

const enc = new TextEncoder();

/** A number as PDF writes it: at most four decimals (a 1/100 mm is 0.028 pt), never an exponent. */
export const pdfNumber = (n: number): string => {
  const r = Math.round(n * 1e4) / 1e4;
  return Object.is(r, -0) ? '0' : String(r);
};

/** A text string: UTF-16 with its byte order mark, in hexadecimal (any character, nothing to escape). */
export const pdfText = (s: string): string => {
  let hex = 'FEFF';
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  return `<${hex}>`;
};

const pad = (n: number, size = 2) => String(n).padStart(size, '0');
export const pdfDate = (d: Date): string =>
  `(D:${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z)`;

const EPSILON_MM = 1e-6;
const HEX_COLOUR = /^#[0-9a-f]{6}$/i;
const finite = (...xs: number[]) => xs.every(Number.isFinite);
const inside = (a: Rect, b: Rect) =>
  a.x >= b.x - EPSILON_MM &&
  a.y >= b.y - EPSILON_MM &&
  a.x + a.w <= b.x + b.w + EPSILON_MM &&
  a.y + a.h <= b.y + b.h + EPSILON_MM;

const CATALOG = 1,
  PAGES = 2,
  INFO = 3,
  INTENT = 4,
  PROFILE = 5;
const MARK_WIDTH_PT = 0.25;

/** A writer of one PDF to `sink`. The header, the catalogue, the information and the colour profile are written now. */
export function pdfWriter(sink: PdfSink, info: PdfInfo): PdfWriter {
  if (info.id !== null && !/^[0-9a-f]+$/i.test(info.id)) throw new PdfError('id: hexadecimal');
  const offsets: number[] = [];
  const kids: number[] = [];
  let bytes = 0,
    next = PROFILE + 1,
    ended = false;
  const emit = (chunk: Uint8Array) => {
    sink(chunk);
    bytes += chunk.length;
  };
  const text = (s: string) => emit(enc.encode(s));
  const object = (n: number, body: string) => {
    offsets[n] = bytes;
    text(`${n} 0 obj\n${body}\nendobj\n`);
  };
  const stream = (n: number, dict: string, data: Uint8Array) => {
    offsets[n] = bytes;
    text(`${n} 0 obj\n<< ${dict} /Length ${data.length} >>\nstream\n`);
    emit(data);
    text('\nendstream\nendobj\n');
  };

  text('%PDF-1.7\n%');
  emit(Uint8Array.of(0xe2, 0xe3, 0xcf, 0xd3, 0x0a));
  stream(PROFILE, '/N 3 /Alternate /DeviceRGB', srgbProfile());
  const name = pdfText(SRGB_PROFILE_NAME);
  object(
    INTENT,
    `<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier ${name} /Info ${name} /RegistryName (http://www.color.org) /DestOutputProfile ${PROFILE} 0 R >>`,
  );
  const date = pdfDate(info.created);
  object(
    INFO,
    `<< /Title ${pdfText(info.title)} /Author ${pdfText(info.author)} /Producer ${pdfText(info.producer)} /CreationDate ${date} /ModDate ${date} >>`,
  );
  object(
    CATALOG,
    `<< /Type /Catalog /Pages ${PAGES} 0 R /OutputIntents [${INTENT} 0 R] /Lang ${pdfText(info.lang)} >>`,
  );

  return {
    get pageCount() {
      return kids.length;
    },
    get byteCount() {
      return bytes;
    },
    addPage(page) {
      if (ended) throw new PdfError('the PDF is ended');
      const { size } = page;
      const media = { x: 0, y: 0, w: size.w, h: size.h };
      if (!finite(size.w, size.h) || size.w <= 0 || size.h <= 0) throw new PdfError('size: positive millimetres');
      const bleed = page.bleed ?? media;
      if (!inside(bleed, media)) throw new PdfError('BleedBox: inside the MediaBox');
      if (page.trim && !inside(page.trim, bleed)) throw new PdfError('TrimBox: inside the BleedBox');
      const box = (r: Rect) => {
        const x0 = r.x * PT_PER_MM,
          y0 = (size.h - r.y - r.h) * PT_PER_MM;
        return `[${[x0, y0, x0 + r.w * PT_PER_MM, y0 + r.h * PT_PER_MM].map(pdfNumber).join(' ')}]`;
      };
      const jpegs = page.images.map((image, i) => {
        const r = image.box;
        if (!finite(r.x, r.y, r.w, r.h) || r.w <= 0 || r.h <= 0) throw new PdfError(`images[${i}]: a box`);
        const c = image.clip;
        if (c && (!finite(c.x, c.y, c.w, c.h) || c.w <= 0 || c.h <= 0)) throw new PdfError(`images[${i}]: a clip`);
        const jpeg = jpegInfo(image.jpeg);
        if (!jpeg) throw new PdfError(`images[${i}]: not a JPEG`);
        if (jpeg.components !== 1 && jpeg.components !== 3) throw new PdfError(`images[${i}]: grey or RGB only`);
        return jpeg;
      });
      const fills = page.fills ?? [];
      fills.forEach((f, i) => {
        const r = f.box;
        if (!finite(r.x, r.y, r.w, r.h) || r.w <= 0 || r.h <= 0) throw new PdfError(`fills[${i}]: a box`);
        if (!HEX_COLOUR.test(f.color)) throw new PdfError(`fills[${i}]: a #rrggbb colour`);
      });
      if (!page.marks.every(l => finite(l.x1, l.y1, l.x2, l.y2))) throw new PdfError('marks: millimetres');
      // checked: from here on, every number taken is written
      const pageNumber = next++,
        contents = next++;
      const draw: string[] = [];
      const names: string[] = [];
      for (const f of fills) {
        const rgb = [1, 3, 5].map(at => pdfNumber(parseInt(f.color.slice(at, at + 2), 16) / 255)).join(' ');
        const r = f.box;
        const [w, h, x, y] = [r.w, r.h, r.x, size.h - r.y - r.h].map(v => pdfNumber(v * PT_PER_MM));
        draw.push(`q /CS0 cs ${rgb} sc ${x} ${y} ${w} ${h} re f Q`);
      }
      page.images.forEach((image, i) => {
        const n = next++;
        const { width, height, components } = jpegs[i];
        const space = components === 3 ? `[/ICCBased ${PROFILE} 0 R]` : '/DeviceGray';
        stream(
          n,
          `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${space} /BitsPerComponent 8 /Filter /DCTDecode`,
          image.jpeg,
        );
        names.push(`/Im${i} ${n} 0 R`);
        const at = (r: Rect) => [r.w, r.h, r.x, size.h - r.y - r.h].map(v => pdfNumber(v * PT_PER_MM));
        const [w, h, x, y] = at(image.box);
        const clip = image.clip && at(image.clip);
        const cut = clip ? `${clip[2]} ${clip[3]} ${clip[0]} ${clip[1]} re W n ` : '';
        draw.push(`q ${cut}${w} 0 0 ${h} ${x} ${y} cm /Im${i} Do Q`);
      });
      if (page.marks.length) {
        const pt = (x: number, y: number) => `${pdfNumber(x * PT_PER_MM)} ${pdfNumber((size.h - y) * PT_PER_MM)}`;
        draw.push(`q 0 0 0 RG ${MARK_WIDTH_PT} w 0 J`);
        for (const l of page.marks) draw.push(`${pt(l.x1, l.y1)} m ${pt(l.x2, l.y2)} l S`);
        draw.push('Q');
      }
      stream(contents, '', enc.encode(`${draw.join('\n')}\n`));
      const boxes = [`/MediaBox ${box(media)}`];
      if (page.bleed) boxes.push(`/BleedBox ${box(page.bleed)}`);
      if (page.trim) boxes.push(`/TrimBox ${box(page.trim)}`);
      const spaces = fills.length ? ` /ColorSpace << /CS0 [/ICCBased ${PROFILE} 0 R] >>` : '';
      object(
        pageNumber,
        `<< /Type /Page /Parent ${PAGES} 0 R ${boxes.join(' ')} /Resources << /XObject << ${names.join(' ')} >>${spaces} >> /Contents ${contents} 0 R >>`,
      );
      kids.push(pageNumber);
    },
    end() {
      if (ended) throw new PdfError('the PDF is ended');
      if (!kids.length) throw new PdfError('a PDF has one page at least');
      ended = true;
      object(PAGES, `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`);
      const xref = bytes;
      const rows = ['xref', `0 ${next}`, '0000000000 65535 f '];
      for (let n = 1; n < next; n++) rows.push(`${pad(offsets[n], 10)} 00000 n `);
      const id = info.id === null ? '' : ` /ID [<${info.id}> <${info.id}>]`;
      text(
        `${rows.join('\n')}\ntrailer\n<< /Size ${next} /Root ${CATALOG} 0 R /Info ${INFO} 0 R${id} >>\nstartxref\n${xref}\n%%EOF\n`,
      );
    },
  };
}
