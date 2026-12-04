// The id of a blob by its content: the SHA-256 of its bytes, in hex. Dessin keeps a project's pictures by it (the
// app's imports, the editor's mixed and pixelised layers): the same bytes are kept once.
export async function blobId(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
