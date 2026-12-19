// The SHA-256 of some bytes, in lower-case hexadecimal, and a blob's id by its content (the same bytes, the same id).
// Dessin keeps a project's pictures by it, Ma Petite Histoire its assets and the pages of its versions.
const hex = (digest: ArrayBuffer) => [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');

/** The SHA-256 of a blob, bytes or text (UTF-8), in hex. */
export async function sha256Hex(data: Blob | Uint8Array<ArrayBuffer> | string): Promise<string> {
  const bytes =
    typeof data === 'string'
      ? new TextEncoder().encode(data)
      : data instanceof Blob
        ? new Uint8Array(await data.arrayBuffer())
        : data;
  return hex(await crypto.subtle.digest('SHA-256', bytes));
}

export const blobId = (blob: Blob) => sha256Hex(blob);
