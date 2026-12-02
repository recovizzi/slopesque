// What the Navigateur's address field holds (openspec: add-browser-app, « Adresse saisie, sans recherche »; design.md,
// decision 5): an address to open, or why not — no search. http:// and https:// as written; without a scheme, a host
// (a name ending in a dot and letters, localhost, an IPv4) with its port and path gets https://; any other scheme, or
// a text with a space or without a dot, is refused. No DOM: tested in address.test.ts.

export type Address = { ok: true; url: string } | { ok: false; error: string };

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const HOST =
  /^(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}|localhost|(?:\d{1,3}\.){3}\d{1,3})(?::\d{1,5})?$/i;

const notAddress = (text: string) =>
  `« ${text.length > 40 ? `${text.slice(0, 39)}…` : text} » n'est pas une adresse (ex. fr.wikipedia.org). ` +
  "La recherche n'est pas disponible pour l'instant.";
const ONLY_WEB = 'Seules les adresses http:// et https:// s’ouvrent ici.';

/** The field's text read: null when empty. */
export function readAddress(raw: string): Address | null {
  const text = raw.trim();
  if (!text) return null;
  if (/\s/.test(text)) return { ok: false, error: notAddress(text) };
  const scheme = SCHEME.exec(text)?.[1]?.toLowerCase();
  // « localhost:3000 » looks like a scheme: a host with its port is not one
  if (scheme && !HOST.test(text.split(/[/?#]/)[0]!)) {
    if (scheme !== 'http' && scheme !== 'https') return { ok: false, error: ONLY_WEB };
    try {
      const u = new URL(text);
      return u.hostname ? { ok: true, url: u.href } : { ok: false, error: notAddress(text) };
    } catch {
      return { ok: false, error: notAddress(text) };
    }
  }
  if (!HOST.test(text.split(/[/?#]/)[0]!)) return { ok: false, error: notAddress(text) };
  try {
    return { ok: true, url: new URL(`https://${text}`).href };
  } catch {
    return { ok: false, error: notAddress(text) };
  }
}

/** The address's protocol, for its pill: `https` (green, a padlock) or `http` (grey). */
export const protocolOf = (url: string): 'https' | 'http' => (url.startsWith('https:') ? 'https' : 'http');

/** An address as the field shows it, and its host (the error card names the site). */
export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
