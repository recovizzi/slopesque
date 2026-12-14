// What the PDF writer reads of a JPEG it passes through (T-260): its size and its channels, from its frame header —
// never decoded.

export interface JpegInfo {
  width: number;
  height: number;
  /** 1: grey, 3: colour (YCbCr or RGB), 4: CMYK. */
  components: number;
}

/** The frame markers (SOF0…SOF15 but DHT, JPG and DAC). */
const isFrame = (m: number) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;

/** A JPEG's size and channels, or null when the bytes are not a JPEG with a frame header. */
export function jpegInfo(b: Uint8Array): JpegInfo | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) {
      i++; // fill byte
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null; // end, or scan data before any frame header
    const length = (b[i + 2] << 8) | b[i + 3];
    if (length < 2) return null;
    if (isFrame(marker)) {
      if (i + 10 > b.length) return null;
      const height = (b[i + 5] << 8) | b[i + 6];
      const width = (b[i + 7] << 8) | b[i + 8];
      const components = b[i + 9];
      return width > 0 && height > 0 && components > 0 ? { width, height, components } : null;
    }
    i += 2 + length;
  }
  return null;
}
