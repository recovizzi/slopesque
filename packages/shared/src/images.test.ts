import { describe, expect, it } from 'vitest';
import { IMAGE_ERRORS, sniffImage, unsupportedFormat } from './images.js';

const bytes = (...parts: (string | number[])[]) => {
  const out: number[] = [];
  for (const p of parts) out.push(...(typeof p === 'string' ? [...p].map(c => c.charCodeAt(0)) : p));
  while (out.length < 32) out.push(0);
  return new Uint8Array(out);
};
const box = (major: string, ...compat: string[]) =>
  bytes([0, 0, 0, 16 + 4 * compat.length], 'ftyp', major, [0, 0, 0, 0], ...compat);
const chunk = (type: string, len = 0) => [
  0,
  0,
  0,
  len,
  ...[...type].map(c => c.charCodeAt(0)),
  ...Array(len + 4).fill(0),
];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

describe('sniffImage', () => {
  it('tells the formats taken by their bytes', () => {
    expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ format: 'jpeg', animated: false });
    expect(sniffImage(bytes(PNG, chunk('IHDR', 13), chunk('IDAT')))).toEqual({ format: 'png', animated: false });
    expect(sniffImage(bytes('GIF89a'))).toEqual({ format: 'gif', animated: true });
    expect(sniffImage(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))).toEqual({ format: 'webp', animated: false });
    expect(sniffImage(bytes([0x49, 0x49, 0x2a, 0]))).toEqual({ format: 'tiff', animated: false });
    expect(sniffImage(bytes('MM', [0, 0x2a]))).toEqual({ format: 'tiff', animated: false });
    expect(sniffImage(bytes('BM', Array(12).fill(0), [40, 0, 0, 0]))).toEqual({ format: 'bmp', animated: false });
    expect(sniffImage(box('heic', 'mif1', 'heic'))).toEqual({ format: 'heic', animated: false });
    expect(sniffImage(box('mif1', 'heix'))).toEqual({ format: 'heic', animated: false });
    expect(sniffImage(box('avif', 'mif1', 'miaf'))).toEqual({ format: 'avif', animated: false });
    expect(sniffImage(box('mif1', 'avif'))).toEqual({ format: 'avif', animated: false });
  });
  it('says when it moves: an animated WebP or PNG, a GIF (maybe)', () => {
    expect(sniffImage(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8X', [10, 0, 0, 0, 0x02]))).toEqual({
      format: 'webp',
      animated: true,
    });
    expect(sniffImage(bytes(PNG, chunk('IHDR', 13), chunk('acTL', 8), chunk('IDAT')))).toEqual({
      format: 'png',
      animated: true,
    });
  });
  it('names the formats refused', () => {
    expect(sniffImage(bytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toEqual({ refused: 'SVG' });
    expect(sniffImage(bytes([0xef, 0xbb, 0xbf], '  <?xml version="1.0"?>\n<!-- x -->\n<svg width="1">'))).toEqual({
      refused: 'SVG',
    });
    expect(sniffImage(bytes([0xff, 0x0a]))).toEqual({ refused: 'JPEG XL' });
    expect(sniffImage(bytes([0, 0, 1, 0, 1, 0]))).toEqual({ refused: 'ICO' });
    expect(sniffImage(bytes('8BPS'))).toEqual({ refused: 'PSD' });
    expect(sniffImage(bytes('%PDF-1.7'))).toEqual({ refused: 'PDF' });
    expect(sniffImage(box('isom', 'mp41'))).toEqual({ refused: 'MP4' });
    expect(sniffImage(box('qt  '))).toEqual({ refused: 'MOV' });
    expect(sniffImage(bytes([0x1a, 0x45, 0xdf, 0xa3]))).toEqual({ refused: 'WebM' });
  });
  it('knows nothing of the rest: not a picture', () => {
    expect(sniffImage(bytes('hello, this is text only'))).toBeNull();
    expect(sniffImage(bytes('<html><body>no</body></html>'))).toBeNull();
    expect(sniffImage(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(sniffImage(box('crx '))).toBeNull();
  });
});

describe('the messages', () => {
  it('name the format and the formats taken', () => {
    expect(unsupportedFormat('SVG')).toBe(
      'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC.',
    );
    expect(unsupportedFormat('SVG', false)).toBe(
      'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF ou AVIF.',
    );
    expect(IMAGE_ERRORS.unreadable).toBe("Ce fichier n'est pas une image lisible.");
  });
});
