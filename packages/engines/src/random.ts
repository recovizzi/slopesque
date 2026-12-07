// The platform's random source, drawn the one way (so the tests' seeded `crypto.getRandomValues` replaces it all).

/** An integer in [0, n) (n ≥ 1), from one 32-bit draw. */
export const randomInt = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n;

/** `n` signs of an alphabet, each from its own 32-bit draw (one call for all of them). */
export const randomSigns = (n: number, alphabet: string) =>
  [...crypto.getRandomValues(new Uint32Array(n))].map(v => alphabet[v % alphabet.length]).join('');
