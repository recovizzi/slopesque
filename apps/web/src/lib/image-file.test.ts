import { afterEach, describe, expect, test, vi } from 'vitest';
import { pastedFile, reduceImage, refusal, sniffFile, tooBig } from './image-file';

const JPEG = [0xff, 0xd8, 0xff, 0xe0, ...Array(28).fill(0)];
const file = (bytes: number[] | string, type = '') =>
  new Blob([typeof bytes === 'string' ? bytes : new Uint8Array(bytes)], { type });

/** The browser's canvas, simulated: createImageBitmap gives `size`, the canvas writes `writes` (null: no WebP). */
function browser(size: { width: number; height: number }, writes: 'webp' | null = 'webp') {
  const drawn: unknown[] = [];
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
      return new Blob([`${this.width}x${this.height}`], { type });
    }
  }
  vi.stubGlobal('createImageBitmap', create);
  vi.stubGlobal('OffscreenCanvas', Canvas);
  return { create, drawn };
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
  test('too heavy past 50 MB', () => {
    expect(tooBig(file(JPEG))).toBeNull();
    expect(tooBig({ size: 51 * 1024 * 1024 } as Blob)).toBe('Fichier trop lourd : 50 Mo au plus.');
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
