// The fingerprint of a file of a book: SHA-256 of its bytes, in lower-case hexadecimal (an asset's name, a page's
// content in the versions).

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');

export async function sha256(data: Blob | Uint8Array<ArrayBuffer> | string): Promise<string> {
  const bytes =
    typeof data === 'string'
      ? new TextEncoder().encode(data)
      : data instanceof Blob
        ? new Uint8Array(await data.arrayBuffer())
        : data;
  return hex(await crypto.subtle.digest('SHA-256', bytes));
}
