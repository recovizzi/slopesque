// What the export tests share: the fixture books as EPUB jobs — their pages rendered as flat JPEGs of the size the
// EPUB asks (one per size, encoded once), a few words and sounds on them —, a silent MP3, a zip read back entry by
// entry from its local headers.
import { drawingText, newUlid, type Book, type BookShape, type EpubPage, type Sound } from '@slopesque/book';
import { fixtureBook } from '@slopesque/book/fixtures';
import jpeg from 'jpeg-js';
import type { EpubJob, EpubPicture } from './epub';

/** One MPEG-1 Layer III frame, 128 kb/s, 44.1 kHz, mono, all its data zero: a valid frame of silence. */
const SILENT_FRAME = (() => {
  const f = new Uint8Array(417);
  f.set([0xff, 0xfb, 0x90, 0xc0]);
  return f;
})();

/** A second of silence as an MP3 (38 frames). */
export function silentMp3(): Uint8Array {
  const out = new Uint8Array(SILENT_FRAME.length * 38);
  for (let i = 0; i < 38; i++) out.set(SILENT_FRAME, i * SILENT_FRAME.length);
  return out;
}

const jpegs = new Map<string, Uint8Array>();
/** A flat JPEG of this size (kept: the pages of a book share a few sizes). */
export function flatJpeg(w: number, h: number): Uint8Array {
  const key = `${w}x${h}`;
  let bytes = jpegs.get(key);
  if (!bytes) {
    const data = new Uint8Array(w * h * 4).fill(230);
    bytes = new Uint8Array(jpeg.encode({ width: w, height: h, data }, 90).data);
    jpegs.set(key, bytes);
  }
  return bytes;
}

export const NOW = new Date('2026-12-14T10:00:00.000Z');
export const TRAP = '</p><script>x()</script> & « nuage »';

const sound = (n: number, name: string, kind: Sound['kind']): Sound => ({
  id: newUlid(NOW.getTime(), () => new Uint8Array(16).fill(n)),
  name,
  assetId: String(n).repeat(64),
  kind,
  durationS: 1,
  bytes: 15_846,
  quality: 'light',
  volume: 0.8,
});

/** A fixture book; the square one with an ambience on page 2 and an effect on page 3. */
export function exportBook(shape: BookShape): Book {
  const { book } = fixtureBook(shape);
  if (shape !== 'square') return book;
  const forest = sound(1, 'Forêt', 'ambiance');
  const gull = sound(2, 'Mouette', 'effect');
  const cue = (n: number, ambiance: string | null, effect: string | null) => ({
    pageId: book.pages[n].id,
    ambianceSoundId: ambiance,
    silence: false,
    effectSoundId: effect,
  });
  return {
    ...book,
    sound: { ...book.sound, sounds: [forest, gull], cues: [cue(2, forest.id, null), cue(3, null, gull.id)] },
  };
}

/** The words of the fixture's pages: its real ones (none: blank pages), a title on the cover, a trap on page 1. */
export function exportTexts(shape: BookShape): string[] {
  const { book, pages } = fixtureBook(shape);
  return pages.map((p, i) =>
    [drawingText(p.draw, p.mainText), i === 0 ? book.title : i === 1 ? TRAP : ''].join('').trim(),
  );
}

/** The page as the render pipeline would give it: a JPEG of the asked size. */
export const flatPicture = async (page: EpubPage, side = 1600): Promise<EpubPicture> => {
  const k = side / Math.max(page.box.w, page.box.h);
  const w = Math.max(1, Math.round(page.box.w * k));
  const h = Math.max(1, Math.round(page.box.h * k));
  return { bytes: flatJpeg(w, h), image: { w, h } };
};

export const epubJob = (shape: BookShape, more: Partial<EpubJob> = {}): EpubJob => ({
  book: exportBook(shape),
  texts: exportTexts(shape),
  side: 1600,
  now: NOW,
  picture: flatPicture,
  sound: async () => silentMp3(),
  ...more,
});

export interface ZipEntry {
  name: string;
  method: number;
  flags: number;
  extra: number;
  /** Where its data starts. */
  data: number;
}

/** The entries of a zip in their order, read from their local headers (sizes from the central directory). */
export function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: ZipEntry[] = [];
  let at = v.getUint32(bytes.length - 22 + 16, true); // the central directory
  const count = v.getUint16(bytes.length - 22 + 10, true);
  for (let i = 0; i < count; i++) {
    const nameLength = v.getUint16(at + 28, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const extra = v.getUint16(local + 28, true);
    out.push({
      name,
      method: v.getUint16(local + 8, true),
      flags: v.getUint16(local + 6, true),
      extra,
      data: local + 30 + v.getUint16(local + 26, true) + extra,
    });
    at += 46 + nameLength + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out.sort((a, b) => a.data - b.data);
}
