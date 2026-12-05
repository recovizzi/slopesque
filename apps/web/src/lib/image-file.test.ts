import { afterEach, describe, expect, test, vi } from 'vitest';
import { fits, heavyAsItIs, heavyRefusal, pastedFile, reduceImage, refusal, sniffFile, STEPS } from './image-file';

const JPEG = [0xff, 0xd8, 0xff, 0xe0, ...Array(28).fill(0)];
const file = (bytes: number[] | string, type = '') =>
  new Blob([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)], { type });

const MB = 1024 * 1024;
/** A file of `bytes` (its size only is read past its first bytes). */
const heavy = (bytes: number) => {
  const f = file(JPEG);
  Object.defineProperty(f, 'size', { value: bytes });
  return f;
};

/** The browser's canvas, simulated: createImageBitmap gives `size`, the canvas writes `writes` (null: no WebP), each
 *  picture weighing what `weigh(width, height, quality)` says (default: a few bytes). */
function browser(
  size: { width: number; height: number },
  writes: 'webp' | null = 'webp',
  weigh: (w: number, h: number, q: number | undefined, type: string) => number = () => 0,
) {
  const drawn: unknown[] = [],
    written: string[] = [];
  const bitmap = (w: number, h: number) => ({ width: w, height: h, close: vi.fn() });
  const create = vi.fn(async (_src: unknown, o?: { resizeWidth: number; resizeHeight: number }) =>
    o ? bitmap(o.resizeWidth, o.resizeHeight) : bitmap(size.width, size.height),
  );
  class Canvas {
    constructor(
      public width: number,
      public height: number,
    ) {}
    getContext() {
      return { drawImage: (b: unknown) => drawn.push(b) };
    }
    async convertToBlob(o: { type: string; quality?: number }) {
      const type = o.type === 'image/webp' && !writes ? 'image/png' : o.type;
      written.push(`${this.width}x${this.height}@${o.quality ?? '-'} ${type}`);
      const b = new Blob([`${this.width}x${this.height}`], { type });
      const bytes = weigh(this.width, this.height, o.quality, type);
      if (bytes) Object.defineProperty(b, 'size', { value: bytes });
      return b;
    }
  }
  vi.stubGlobal('createImageBitmap', create);
  vi.stubGlobal('OffscreenCanvas', Canvas);
  return { create, drawn, written };
}
afterEach(() => vi.unstubAllGlobals());

describe('the format of a file', () => {
  test('read from its bytes, refused by name, or not a picture', async () => {
    expect(await sniffFile(file(JPEG, 'application/octet-stream'))).toEqual({ format: 'jpeg', animated: false });
    expect(refusal(await sniffFile(file(JPEG)))).toBeNull();
    expect(refusal(await sniffFile(file('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'image/svg+xml')))).toBe(
      'Format non pris en charge (SVG) : envoie une image JPEG, PNG, WebP, GIF, AVIF ou HEIC.',
    );
    expect(refusal(await sniffFile(file('just some words, no picture here')))).toMatch(/n'est pas une image/);
  });
  test('an animated PNG (acTL before its IDAT) counts as an animation: sent as it is (openspec: fix-apng)', async () => {
    const chunk = (type: string, size = 0) => [
      0,
      0,
      0,
      size,
      ...[...type].map(c => c.charCodeAt(0)),
      ...Array<number>(size + 4).fill(0),
    ];
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunk('IHDR', 13)];
    const apng = await sniffFile(file([...png, ...chunk('acTL', 8), ...chunk('IDAT')]));
    expect(apng).toEqual({ format: 'png', animated: true });
    expect(await sniffFile(file([...png, ...chunk('IDAT'), ...chunk('acTL', 8)]))).toEqual({
      format: 'png',
      animated: false,
    });
    const f = file(png);
    expect(await reduceImage(f, apng)).toBe(f); // never drawn again: it would lose its frames
    expect(heavyAsItIs(heavy(60 * MB), apng)).toBe(heavyRefusal(60 * MB));
  });
  test('50 MB at most; the weight refused said in MB rounded up', () => {
    expect(fits(heavy(50 * MB))).toBe(true);
    expect(fits(heavy(50 * MB + 1))).toBe(false);
    expect(heavyRefusal(72.2 * MB)).toBe("Image trop lourde (73 Mo) : elle n'a pas pu être allégée sous 50 Mo.");
    expect(heavyRefusal(50 * MB + 1)).toMatch(/^Image trop lourde \(51 Mo\)/);
  });
  test('past 50 MB, an animation or a HEIC is refused as it is (nothing can lighten it); a still picture is not', () => {
    const big = heavy(73 * MB);
    expect(heavyAsItIs(big, { format: 'gif', animated: true })).toBe(heavyRefusal(73 * MB));
    expect(heavyAsItIs(big, { format: 'heic', animated: false })).toBe(heavyRefusal(73 * MB));
    expect(heavyAsItIs(big, { format: 'png', animated: false })).toBeNull();
    expect(heavyAsItIs(heavy(MB), { format: 'gif', animated: true })).toBeNull();
  });
});

describe('reduceImage', () => {
  test('a still picture above 4096 px: reduced to 4096 px, in WebP', async () => {
    const { create } = browser({ width: 8000, height: 6000 });
    const f = file(JPEG);
    const out = await reduceImage(f, await sniffFile(f));
    expect(out.type).toBe('image/webp');
    expect(await out.text()).toBe('4096x3072');
    expect(create).toHaveBeenLastCalledWith(expect.anything(), {
      resizeWidth: 4096,
      resizeHeight: 3072,
      resizeQuality: 'high',
    });
  });
  test('without WebP in the browser: JPEG for a JPEG, PNG otherwise', async () => {
    browser({ width: 3000, height: 9000 }, null);
    const jpeg = await reduceImage(file(JPEG), { format: 'jpeg', animated: false });
    expect(jpeg.type).toBe('image/jpeg');
    expect(await jpeg.text()).toBe('1365x4096');
    expect((await reduceImage(file(JPEG), { format: 'png', animated: false })).type).toBe('image/png');
  });
  test('4096 px or less, an animation, a HEIC, what the browser can not read: as it is', async () => {
    const { create } = browser({ width: 4096, height: 2000 });
    const f = file(JPEG);
    expect(await reduceImage(f, { format: 'jpeg', animated: false })).toBe(f);
    create.mockClear();
    expect(await reduceImage(f, { format: 'gif', animated: true })).toBe(f);
    expect(await reduceImage(f, { format: 'webp', animated: true })).toBe(f);
    expect(await reduceImage(f, { format: 'heic', animated: false })).toBe(f);
    expect(create).not.toHaveBeenCalled();
    create.mockRejectedValueOnce(new Error('TIFF'));
    expect(await reduceImage(f, { format: 'tiff', animated: false })).toBe(f);
  });
});

describe('compressed on the device past 50 MB (update-image-formats, decision 12)', () => {
  test('a still picture of 4096 px or less above 50 MB: written again at its size, the first step that fits', async () => {
    const { written } = browser({ width: 3800, height: 3800 });
    const out = await reduceImage(heavy(55 * MB), { format: 'bmp', animated: false });
    expect(out.type).toBe('image/webp');
    expect(await out.text()).toBe('3800x3800');
    expect(written).toEqual(['3800x3800@0.92 image/webp']);
  });
  test('still too heavy: the quality, then the size lowered step by step until it fits', async () => {
    // a picture whose WebP weighs 30 bytes per pixel at 0.92, less as the quality goes down
    const { written } = browser({ width: 3000, height: 2000 }, 'webp', (w, h, q) => w * h * ((q ?? 1) * 40 - 28));
    const out = await reduceImage(heavy(60 * MB), { format: 'png', animated: false });
    expect(written).toEqual([
      '3000x2000@0.92 image/webp', // 52.6 MB
      '3000x2000@0.8 image/webp', // 24 MB
    ]);
    expect(out.size).toBe(3000 * 2000 * (0.8 * 40 - 28));
  });
  test('above 4096 px too: reduced first, then compressed', async () => {
    const { written } = browser({ width: 8000, height: 8000 }, 'webp', (w, h, q) => (q === 0.92 ? 60 * MB : MB));
    const out = await reduceImage(file(JPEG), { format: 'jpeg', animated: false });
    expect(await out.text()).toBe('4096x4096');
    expect(written).toEqual(['4096x4096@0.92 image/webp', '4096x4096@0.8 image/webp']);
  });
  test('no step fits: the original back (the caller refuses it for its weight)', async () => {
    const { written } = browser({ width: 3000, height: 3000 }, 'webp', () => 51 * MB);
    const f = heavy(70 * MB);
    expect(await reduceImage(f, { format: 'png', animated: false })).toBe(f);
    expect(written).toHaveLength(STEPS.length);
    expect(written.at(-1)).toBe('750x750@0.65 image/webp');
  });
  test('without WebP: JPEG for a JPEG, PNG otherwise, smaller at each step', async () => {
    const { written } = browser({ width: 4000, height: 4000 }, null, w => (w > 2000 ? 60 * MB : MB));
    const out = await reduceImage(heavy(55 * MB), { format: 'png', animated: false });
    expect(out.type).toBe('image/png');
    expect(written.filter(x => x.includes('@-'))).toEqual([
      '4000x4000@- image/png',
      '4000x4000@- image/png',
      '3000x3000@- image/png',
      '2000x2000@- image/png',
    ]);
  });
  test('an animation, a HEIC, what the browser can not read: never written again, whatever their weight', async () => {
    const { create } = browser({ width: 1000, height: 1000 });
    const f = heavy(73 * MB);
    expect(await reduceImage(f, { format: 'gif', animated: true })).toBe(f);
    expect(await reduceImage(f, { format: 'heic', animated: false })).toBe(f);
    expect(create).not.toHaveBeenCalled();
    create.mockRejectedValueOnce(new Error('TIFF'));
    expect(await reduceImage(f, { format: 'tiff', animated: false })).toBe(f);
  });
});

describe('pastedFile', () => {
  const clip = (files: File[], text = '') => ({
    files,
    getData: (t: string) => (t === 'text/plain' ? text : ''),
  });
  const shot = new File([new Uint8Array(JPEG)], 'image.png', { type: 'image/png' });
  test('a picture alone: the picture', () => {
    expect(pastedFile(clip([shot]))).toBe(shot);
  });
  test('a text (with or without a picture): the text, as always', () => {
    expect(pastedFile(clip([shot], 'A1\tB1'))).toBeNull();
    expect(pastedFile(clip([], 'bonjour'))).toBeNull();
    expect(pastedFile(clip([]))).toBeNull();
  });
});
