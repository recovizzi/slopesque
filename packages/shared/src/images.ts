// Picture formats (openspec: media-storage, Formats reçus): told by the file's first bytes (its signature, never its
// name nor the type it claims), one rule for the panel (its preview refuses before sending) and the server (which
// decides, converting everything to WebP).

/** The formats a picture is taken in. */
export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif' | 'tiff' | 'bmp' | 'heic';
/** What a file's first bytes say: a format taken (`animated`: a GIF — maybe —, an animated WebP or PNG), a format
 *  refused (its name, for the message), or nothing known (null: not a picture, or a broken one). */
export type SniffedImage = { format: ImageFormat; animated: boolean } | { refused: string } | null;

/** The refusals, written once (the server's answer, the panel's preview). */
export const IMAGE_ERRORS = {
  unreadable: "Ce fichier n'est pas une image lisible.",
  heicOff: 'Les images HEIC sont désactivées sur ce serveur.',
  tooBig: 'Fichier trop lourd : 50 Mo au plus.',
} as const;

/** « Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC. » (HEIC left out when the
 *  server has it turned off). */
export function unsupportedFormat(name: string, heic = true) {
  return `Format non pris en charge (${name}) : envoie une image JPEG, PNG, WebP, GIF${heic ? ', AVIF ou HEIC' : ' ou AVIF'}.`;
}

const ascii = (b: Uint8Array, at: number, n: number) => String.fromCharCode(...b.subarray(at, at + n));
const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((x, i) => b[at + i] === x);
const u32be = (b: Uint8Array, at: number) =>
  ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'];
const AVIF_BRANDS = ['avif', 'avis'];
const VIDEO_BRANDS: Record<string, string> = { 'qt  ': 'MOV', '3gp4': '3GP', '3gp5': '3GP', '3g2a': '3GP' };
const MP4_BRANDS = ['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'dash', 'M4V ', 'M4A '];
/** A BMP's second header (its size says its version). */
const BMP_HEADERS = [12, 16, 40, 52, 56, 64, 108, 124];

/** An ISO media file (HEIF, AVIF, MP4…): its brands, the major one first. */
function isoBrands(b: Uint8Array) {
  const size = Math.min(u32be(b, 0), b.length, 256);
  const brands = [ascii(b, 8, 4)];
  for (let at = 16; at + 4 <= size; at += 4) brands.push(ascii(b, at, 4));
  return brands;
}

/** Is this PNG animated (an `acTL` chunk before its pictures)? */
function apng(b: Uint8Array) {
  for (let at = 8; at + 8 <= b.length;) {
    const type = ascii(b, at + 4, 4);
    if (type === 'acTL') return true;
    if (type === 'IDAT') return false;
    at += 12 + u32be(b, at);
  }
  return false;
}

/** The format of a file from its first bytes (64 kB are enough: an animated PNG says so before its pictures). */
export function sniffImage(b: Uint8Array): SniffedImage {
  if (b.length < 12) return null;
  if (starts(b, [0xff, 0xd8, 0xff])) return { format: 'jpeg', animated: false };
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { format: 'png', animated: apng(b) };
  if (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a') return { format: 'gif', animated: true };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP')
    return { format: 'webp', animated: ascii(b, 12, 4) === 'VP8X' && b.length > 20 && (b[20]! & 0x02) !== 0 };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'AVI ') return { refused: 'AVI' };
  if (starts(b, [0x49, 0x49, 0x2a, 0x00]) || starts(b, [0x4d, 0x4d, 0x00, 0x2a]))
    return { format: 'tiff', animated: false };
  if (ascii(b, 0, 2) === 'BM' && b.length > 18 && BMP_HEADERS.includes(b[14]! | (b[15]! << 8)))
    return { format: 'bmp', animated: false };
  if (ascii(b, 4, 4) === 'ftyp') {
    const brands = isoBrands(b);
    if (brands.some(x => AVIF_BRANDS.includes(x))) return { format: 'avif', animated: false };
    if (brands.some(x => HEIC_BRANDS.includes(x)) || brands[0] === 'mif1' || brands[0] === 'msf1')
      return { format: 'heic', animated: false };
    if (VIDEO_BRANDS[brands[0]!]) return { refused: VIDEO_BRANDS[brands[0]!]! };
    if (MP4_BRANDS.includes(brands[0]!)) return { refused: 'MP4' };
    return null;
  }
  if (starts(b, [0xff, 0x0a]) || starts(b, [0, 0, 0, 0x0c, 0x4a, 0x58, 0x4c, 0x20])) return { refused: 'JPEG XL' };
  if (starts(b, [0, 0, 1, 0]) || starts(b, [0, 0, 2, 0])) return { refused: 'ICO' };
  if (ascii(b, 0, 4) === '8BPS') return { refused: 'PSD' };
  if (ascii(b, 0, 5) === '%PDF-') return { refused: 'PDF' };
  if (starts(b, [0x1a, 0x45, 0xdf, 0xa3])) return { refused: 'WebM' };
  // an SVG is text: markup (after a byte-order mark, spaces, an XML declaration or comments) with an <svg> element
  const text = ascii(b, 0, 4096)
    .replace(/^\u00ef\u00bb\u00bf/, '') // a UTF-8 byte-order mark, read byte by byte
    .trimStart();
  if (text.startsWith('<') && /<svg[\s>]/i.test(text)) return { refused: 'SVG' };
  return null;
}
