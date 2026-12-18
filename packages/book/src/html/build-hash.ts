// A book's build hash (T-174): the same book read by the same reader gives the same hash, whenever and by whichever
// extension it was built — SHA-256 of the manifest without its `build` block (its date, its hash, the extension's
// version), in canonical JSON (keys sorted), and of the reader's hash. Web Crypto: the panel and the server alike.
import { canonicalJson, sha256Hex } from '../digest.js';
import type { BookManifest } from '../schema/manifest.js';

/** The build hash of a book for a reader (its `reader.json` hash). */
export async function bookBuildHash(manifest: BookManifest, readerHash: string): Promise<string> {
  const { build: _build, ...content } = manifest;
  return sha256Hex(`${canonicalJson(content)}\n${readerHash}`);
}
