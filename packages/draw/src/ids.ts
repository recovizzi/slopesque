// Ids of the document's elements (layers, paths, strokes, frames, stamps): short, random, stable.
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LENGTH = 12;

/** A new id: 12 characters of [0-9a-zA-Z] (≈ 71 bits), from the platform's random source. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH));
  let id = '';
  for (const b of bytes) id += ALPHABET[b % ALPHABET.length];
  return id;
}
