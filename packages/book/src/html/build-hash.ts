// A book's build hash (T-174): the same book read by the same reader gives the same hash, whenever and by whichever
// extension it was built — SHA-256 of the manifest without its `build` block (its date, its hash, the extension's
// version), in canonical JSON (keys sorted), and of the reader's hash. Web Crypto: the panel and the server alike.
import type { BookManifest } from '../schema/manifest.js';

/** `value` as JSON with every object's keys sorted: two equal values give the same text. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(v => (v === undefined ? 'null' : canonicalJson(v))).join(',')}]`;
  if (value !== null && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .filter(k => (value as Record<string, unknown>)[k] !== undefined)
      .map(k => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}

/** SHA-256 of a text, in lower-case hexadecimal. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The build hash of a book for a reader (its `reader.json` hash). */
export async function bookBuildHash(manifest: BookManifest, readerHash: string): Promise<string> {
  const { build: _build, ...content } = manifest;
  return sha256Hex(`${canonicalJson(content)}\n${readerHash}`);
}
