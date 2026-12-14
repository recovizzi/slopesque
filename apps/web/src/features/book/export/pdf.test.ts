// A PDF as the panel makes it: the writer loaded on demand, the pages asked one at a time, the file in parts, the
// progress, the stop (T-264, X-P7; the file's structure is read back in packages/book).
import { TRIM_MM } from '@slopesque/book';
import type { PdfPage } from '@slopesque/book/pdf';
import { describe, expect, it } from 'vitest';
import { makePdf } from './pdf';
import { BlobParts } from './parts';
import { flatJpeg } from './test-support';

const INFO = {
  title: 'Pipo',
  author: 'Léa',
  lang: 'fr',
  created: new Date(0),
  producer: 'Ma Petite Histoire',
  id: null,
};
const page = (): PdfPage => ({
  size: TRIM_MM.square,
  bleed: null,
  trim: null,
  images: [{ jpeg: flatJpeg(16, 16), box: { x: 0, y: 0, ...TRIM_MM.square } }],
  marks: [],
});

describe('a PDF of the book', () => {
  it('writes the pages asked one at a time into one file, and says how far it is', async () => {
    const progress: string[] = [];
    let rendering = 0;
    const blob = await makePdf({
      info: INFO,
      count: 4,
      page: async () => {
        expect(rendering++).toBe(0);
        await Promise.resolve();
        rendering--;
        return page();
      },
      progress: (done, total) => progress.push(`${done}/${total}`),
    });
    expect(blob.type).toBe('application/pdf');
    const text = new TextDecoder('latin1').decode(new Uint8Array(await blob.arrayBuffer()));
    expect(text.startsWith('%PDF-1.7')).toBe(true);
    expect(text).toContain('/Count 4');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(progress).toEqual(['1/4', '2/4', '3/4', '4/4']);
  });

  it('stops when asked: no file, no page asked after', async () => {
    const stop = new AbortController();
    let asked = 0;
    const made = makePdf({
      info: INFO,
      count: 48,
      signal: stop.signal,
      page: async i => {
        asked++;
        if (i === 19) stop.abort();
        return page();
      },
    });
    await expect(made).rejects.toThrow(/abort/i);
    expect(asked).toBe(20);
  });
});

describe('a file in parts', () => {
  it('keeps every byte in order, gathered a few megabytes at a time', async () => {
    const parts = new BlobParts();
    const big = new Uint8Array(3 * 1024 * 1024).fill(7);
    parts.push(Uint8Array.of(1, 2));
    parts.push(big);
    parts.push(big);
    parts.push(Uint8Array.of(3));
    expect(parts.size).toBe(2 + 2 * big.length + 1);
    const bytes = new Uint8Array(await parts.blob('x/y').arrayBuffer());
    expect(bytes.length).toBe(parts.size);
    expect([bytes[0], bytes[1], bytes[2], bytes.at(-2), bytes.at(-1)]).toEqual([1, 2, 7, 7, 3]);
  });
});
