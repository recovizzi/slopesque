// A file's size in French units, the one format of the panel (the chat's attachment, the Stickers' review and sheets,
// the Dessin's projects): kibi-based (1 Ko = 1 024 octets, as the files' own managers say it), at least « 1 Ko », a
// decimal under 10 Mo (« 1,4 Mo »), none from there (« 18 Mo »).
const KO = 1024,
  MO = KO * KO;

const megabytes = (bytes: number) =>
  (bytes / MO).toLocaleString('fr-FR', { maximumFractionDigits: bytes < 10 * MO ? 1 : 0 });

export function formatBytes(bytes: number) {
  if (bytes < MO) return `${Math.max(1, Math.round(bytes / KO))} Ko`;
  return `${megabytes(bytes)} Mo`;
}

/** Two sizes under one unit, always in Mo (« 12 / 18 Mo »: a progress), each with the decimal rule of `formatBytes`. */
export const formatBytesPair = (a: number, b: number) => `${megabytes(a)} / ${megabytes(b)} Mo`;

const CHUNK = 0x8000;

/** Bytes in base64, a slice at a time (no spread of a large array). */
export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}
