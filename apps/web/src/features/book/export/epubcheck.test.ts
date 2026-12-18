// EPUBCheck on the EPUBs of the three fixture books, as the panel makes them (T-253): no error. And a broken one (its
// cover picture declared at an address that is not in the file) is caught. Without Java — or without network for its
// first download — a local run skips it and says why; `EPUBCHECK=run` (the CI's EPUBCheck job) makes that a failure,
// `EPUBCHECK=skip` (the CI's `pnpm check`, which leaves it to that job) skips it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { BookShape } from '@slopesque/book';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { epubcheck, install, javaVersion } from '../../../../scripts/epubcheck.mjs';
import { makeEpub } from './epub';
import { epubJob } from './test-support';

const SHAPES: BookShape[] = ['square', 'portrait', 'landscape'];
const required = process.env.EPUBCHECK === 'run';
const left = process.env.EPUBCHECK === 'skip';

/** The jar, or the reason it cannot run here. */
async function ready(): Promise<{ jar: string } | { why: string }> {
  if (!javaVersion()) return { why: "Java n'est pas installé" };
  try {
    return { jar: await install() };
  } catch (e) {
    return { why: e instanceof Error ? e.message : String(e) };
  }
}

describe('EPUBCheck on the fixture books', () => {
  it('finds no error in their EPUBs, and finds the broken one', async ctx => {
    if (left) return ctx.skip('EPUBCheck : son propre job de la CI le lance.');
    const r = await ready();
    if ('why' in r) {
      const message = `EPUBCheck sauté : ${r.why} (le job EPUBCheck de la CI le lance).`;
      if (required) throw new Error(message);
      process.stderr.write(`\n${message}\n\n`); // the reporter keeps a passing or skipped test's console quiet
      return ctx.skip(message);
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mph-epub-'));
    const written: string[] = [];
    let square = new Uint8Array();
    for (const shape of SHAPES) {
      const { blob, name } = await makeEpub(epubJob(shape));
      const bytes = new Uint8Array(await blob.arrayBuffer());
      fs.writeFileSync(path.join(dir, name), bytes);
      written.push(path.join(dir, name));
      if (shape === 'square') square = bytes;
    }
    const entries = unzipSync(square);
    const opf = strFromU8(entries['EPUB/package.opf']).replace('images/page-000.jpg', 'images/gone.jpg');
    expect(opf).toContain('href="images/gone.jpg" media-type="image/jpeg" properties="cover-image"');
    const broken = zipSync({
      ...entries,
      'EPUB/package.opf': strToU8(opf),
      mimetype: [entries.mimetype, { level: 0 }],
    });
    fs.writeFileSync(path.join(dir, 'broken.epub'), broken);
    const found = await Promise.all([...written, path.join(dir, 'broken.epub')].map(f => epubcheck(r.jar, f)));
    written.forEach((f, i) => expect(found[i], path.basename(f)).toEqual([]));
    expect(found[3].join('\n')).toMatch(/ERROR\(RSC-001\).*gone\.jpg/);
    fs.rmSync(dir, { recursive: true });
  }, 300_000);
});
