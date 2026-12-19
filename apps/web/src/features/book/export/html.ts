// The book to read anywhere (spec « Le livre en un seul fichier HTML », « Archive site », F-140…F-144, T-170…T-176):
// the single file — `bookPage` in `inline` mode, the reader's code and style sheet in the page, each texture and
// sound in a `data:` address, the icon too —, assembled as a Blob of parts (never one string of the whole book); and
// the site archive — the same page in `files` mode, the reader beside it, `manifest.json`, `textures/` and `sounds/`,
// every path relative (the root of a domain, a sub-folder). Pure assembly: the files come from `buildBook`.
import { bookPage, mapManifestFiles, type ManifestFileKind } from '@slopesque/book';
import { toBase64 } from '../../../lib/bytes';
import { zipWriter } from '../../../lib/zip';
import type { BuiltBook } from './build';
import { BlobParts } from './parts';
import type { ReaderFiles } from './reader-files';

export const HTML_TYPE = 'text/html';
export const ZIP_TYPE = 'application/zip';

const TYPES: Record<ManifestFileKind, string> = { texture: 'image/webp', audio: 'audio/mpeg' };

/** A Blob as a `data:` address of `type`. */
export async function dataUri(blob: Blob, type: string): Promise<string> {
  return `data:${type};base64,${toBase64(new Uint8Array(await blob.arrayBuffer()))}`;
}

/** The single file `<slug>.html` (`icon`: the cover's picture as a `data:` address, or none). */
export async function singleHtml(
  built: BuiltBook,
  reader: ReaderFiles,
  icon: string | null,
  signal?: AbortSignal,
): Promise<{ blob: Blob; name: string }> {
  const uris = new Map<string, string>();
  for (const [sha, f] of built.files) {
    signal?.throwIfAborted();
    uris.set(sha, await dataUri(f.blob, TYPES[f.kind]));
  }
  const manifest = mapManifestFiles(built.manifest, ref => uris.get(ref) ?? ref);
  const parts = bookPage({
    mode: 'inline',
    manifest,
    reader: { code: reader.code, css: reader.css },
    icon: icon === null ? null : { href: icon, touch: null },
    links: null,
  });
  return { blob: new Blob(parts, { type: `${HTML_TYPE};charset=utf-8` }), name: `${built.book.slug}.html` };
}

/** Where a file goes in the archive. */
export const sitePath = (sha: string, kind: ManifestFileKind) =>
  kind === 'texture' ? `textures/${sha}.webp` : `sounds/${sha}.mp3`;

const encoder = new TextEncoder();

/** The site archive `<slug>-site.zip`: `index.html`, the reader, `manifest.json`, `textures/`, `sounds/`. */
export async function siteArchive(
  built: BuiltBook,
  reader: ReaderFiles,
  signal?: AbortSignal,
): Promise<{ blob: Blob; name: string }> {
  const parts = new BlobParts();
  const zip = zipWriter(c => parts.push(c), { level: 9, mtime: new Date(built.manifest.build.date) });
  const files = { script: `reader-${reader.hash}.js`, style: `reader-${reader.hash}.css` };
  const manifest = mapManifestFiles(built.manifest, (ref, kind) => sitePath(ref, kind));
  const page = bookPage({
    mode: 'files',
    manifest,
    reader: files,
    manifestUrl: 'manifest.json',
    icon: null,
    links: null,
  });
  zip.add('index.html', encoder.encode(page.join('')), false);
  zip.add(files.script, encoder.encode(reader.code), false);
  zip.add(files.style, encoder.encode(reader.css), false);
  zip.add('manifest.json', encoder.encode(JSON.stringify(manifest)), false);
  for (const [sha, f] of built.files) {
    signal?.throwIfAborted();
    zip.add(sitePath(sha, f.kind), new Uint8Array(await f.blob.arrayBuffer()), true);
  }
  zip.end();
  return { blob: parts.blob(ZIP_TYPE), name: `${built.book.slug}-site.zip` };
}
