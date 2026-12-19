// The EPUB as the panel makes it, read back from its zip (the text files' own checks are packages/book's): `mimetype`
// first and stored, every file of the package there and nothing else, the pages asked one at a time, the progress, the
// stop.
import { EPUB_PATHS, type EpubPage } from '@slopesque/book';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { EpubError, makeEpub } from './epub';
import { epubJob, flatPicture, zipEntries } from './test-support';

const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
const text = (b: Uint8Array | undefined) => new TextDecoder().decode(b);

describe('the EPUB', () => {
  it('starts with `mimetype`, stored, without an extra field, and is named by the slug', async () => {
    const { blob, name } = await makeEpub(epubJob('square'));
    expect(name).toBe('pipo-le-petit-nuage.epub');
    expect(blob.type).toBe('application/epub+zip');
    const bytes = await bytesOf(blob);
    const [first] = zipEntries(bytes);
    expect(first).toMatchObject({ name: 'mimetype', method: 0, extra: 0 });
    expect(text(bytes.subarray(30, 38))).toBe('mimetype');
    expect(text(bytes.subarray(38, 58))).toBe('application/epub+zip');
  });

  it('holds what its package declares and nothing else; pictures and sounds stored', async () => {
    const files = unzipSync(await bytesOf((await makeEpub(epubJob('square'))).blob));
    const opf = text(files[EPUB_PATHS.package]);
    const declared = [...opf.matchAll(/ href="([^"]+)"/g)].map(m => `EPUB/${m[1]}`);
    const others = [EPUB_PATHS.mimetype, EPUB_PATHS.container, EPUB_PATHS.package];
    expect(new Set(Object.keys(files))).toEqual(new Set([...declared, ...others]));
    expect(declared.filter(p => p.endsWith('.mp3'))).toHaveLength(2);
    expect(text(files[EPUB_PATHS.container])).toContain('full-path="EPUB/package.opf"');
    expect(text(files['EPUB/pages/page-002.xhtml'])).toContain('<button type="button" class="mph-sound"');
    const bytes = await bytesOf((await makeEpub(epubJob('square'))).blob);
    for (const e of zipEntries(bytes)) expect(e.method).toBe(/\.(jpg|png|mp3)$|^mimetype$/.test(e.name) ? 0 : 8);
  });

  it('asks for the pages one at a time, in order, and says how far it is', async () => {
    const asked: number[] = [];
    const progress: string[] = [];
    let rendering = 0;
    await makeEpub(
      epubJob('portrait', {
        picture: async (page: EpubPage) => {
          expect(rendering++).toBe(0);
          asked.push(page.index);
          const picture = await flatPicture(page);
          rendering--;
          return picture;
        },
        progress: (done, total) => progress.push(`${done}/${total}`),
      }),
    );
    // the endpapers' one picture asked once, for the front one (spine index 1)
    expect(asked).toEqual([0, 1, 2, 3, 4, 5, 7]);
    expect(progress).toEqual(['1/8', '2/8', '3/8', '4/8', '5/8', '6/8', '7/8', '8/8']);
  });

  it.each(['square', 'portrait', 'landscape'] as const)(
    'puts the %s book’s endpapers in its spine, facing page 1 and the last page, their one picture once',
    async shape => {
      const files = unzipSync(await bytesOf((await makeEpub(epubJob(shape))).blob));
      const opf = text(files[EPUB_PATHS.package]);
      const spine = [...opf.matchAll(/<itemref idref="([^"]+)" properties="page-spread-(left|right)"\/>/g)];
      expect(spine.map(m => m[1])).toEqual([
        'page-000',
        'endpaper-front',
        'page-001',
        'page-002',
        'page-003',
        'page-004',
        'endpaper-back',
        'page-005',
      ]);
      expect(spine.map(m => m[2]).join(' ')).toBe('right left right left right left right left');
      expect(Object.keys(files).filter(f => f.startsWith('EPUB/images/'))).toHaveLength(6 + 1);
      const garde = text(files['EPUB/pages/endpaper-back.xhtml']);
      expect(garde).toContain('<img class="mph-picture" src="../images/endpaper.jpg" alt="Garde de fin"');
      expect(garde).not.toMatch(/mph-text|<audio|<button/);
    },
  );

  it('stops when asked: no file, no page asked after', async () => {
    const stop = new AbortController();
    const asked: number[] = [];
    const made = makeEpub(
      epubJob('landscape', {
        signal: stop.signal,
        picture: async page => {
          asked.push(page.index);
          if (page.index === 2) stop.abort();
          return flatPicture(page);
        },
      }),
    );
    await expect(made).rejects.toThrow(/abort/i);
    expect(asked).toEqual([0, 1, 2]);
  });

  it('refuses a picture that is not of its type', async () => {
    const made = makeEpub(
      epubJob('landscape', {
        picture: async () => ({ bytes: Uint8Array.of(1, 2, 3, 4), image: { w: 1, h: 1 } }),
      }),
    );
    await expect(made).rejects.toThrow(EpubError);
  });
});
