// The book to read anywhere (spec « Le livre en un seul fichier HTML », « Archive site », F-140…F-144, T-170…T-176):
// the single file — `bookPage` in `inline` mode, the reader's code and style sheet in the page, each texture and
// sound in a `data:` address, the icon too —, assembled as a Blob of parts (never one string of the whole book); and
// the site archive — the same page in `files` mode, the reader beside it, `manifest.json`, `textures/` and `sounds/`,
// every path relative (the root of a domain, a sub-folder). Pure assembly: the files come from `buildBook`.
import { bookPage, mapManifestFiles, type ManifestFileKind } from '@slopesque/book';
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import type { BuiltBook } from './build';
import { BlobParts } from './parts';
import type { ReaderFiles } from './reader-files';

export const HTML_TYPE = 'text/html';
export const ZIP_TYPE = 'application/zip';

const TYPES: Record<ManifestFileKind, string> = { texture: 'image/webp', audio: 'audio/mpeg' };
const CHUNK = 0x8000;

/** Bytes in base64, a slice at a time (no spread of a large array). */
export function base64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

/** A Blob as a `data:` address of `type`. */
export async function dataUri(blob: Blob, type: string): Promise<string> {
  return `data:${type};base64,${base64(new Uint8Array(await blob.arrayBuffer()))}`;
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
    icon,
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
  let failure: Error | null = null;
  const zip = new Zip((err, data) => {
    if (err) failure = err;
    else parts.push(data);
  });
  const add = (path: string, bytes: Uint8Array, stored: boolean) => {
    const file = stored ? new ZipPassThrough(path) : new ZipDeflate(path, { level: 9 });
    file.mtime = new Date(built.manifest.build.date);
    zip.add(file);
    file.push(bytes, true);
    if (failure) throw failure;
  };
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
  add('index.html', encoder.encode(page.join('')), false);
  add(files.script, encoder.encode(reader.code), false);
  add(files.style, encoder.encode(reader.css), false);
  add('manifest.json', encoder.encode(JSON.stringify(manifest)), false);
  for (const [sha, f] of built.files) {
    signal?.throwIfAborted();
    add(sitePath(sha, f.kind), new Uint8Array(await f.blob.arrayBuffer()), true);
  }
  zip.end();
  if (failure) throw failure;
  return { blob: parts.blob(ZIP_TYPE), name: `${built.book.slug}-site.zip` };
}
