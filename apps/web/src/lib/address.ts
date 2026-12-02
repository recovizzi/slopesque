// What the Navigateur's address field holds (openspec: add-browser-app, « Adresse saisie ou recherche Google »,
// « Adresses http, https d'abord »; design.md, decisions 5 and 13): an address to open, a Google search, or why not.
// https:// as written; http://, or a host without a scheme (a name ending in a dot and letters, localhost, an IPv4)
// with its port and path: opened in https first, the http address its fallback; any other scheme refused; any other
// text (a space, no dot…) searched on Google (`igu=1`: Google then lets itself be framed). No DOM: address.test.ts.

/** `fallback`: the http address to try when the https one fails (null: none). */
export type Address = { ok: true; url: string; fallback: string | null } | { ok: false; error: string };

const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const HOST =
  /^(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}|localhost|(?:\d{1,3}\.){3}\d{1,3})(?::\d{1,5})?$/i;
const ONLY_WEB = 'Seules les adresses http:// et https:// s’ouvrent ici.';

/** The Google search of `text`, as the Navigateur opens it. */
export function searchUrl(text: string): string {
  const u = new URL('https://www.google.com/search');
  u.searchParams.set('q', text);
  u.searchParams.set('igu', '1');
  return u.href;
}
const search = (text: string): Address => ({ ok: true, url: searchUrl(text), fallback: null });

/** An address opened in https first: an http one gets its https version, itself in fallback. */
export function secureFirst(url: URL): Address {
  if (url.protocol === 'https:') return { ok: true, url: url.href, fallback: null };
  const secure = new URL(url.href);
  secure.protocol = 'https:';
  return { ok: true, url: secure.href, fallback: url.href };
}

/** The field's text read: null when empty. */
export function readAddress(raw: string): Address | null {
  const text = raw.trim();
  if (!text) return null;
  if (/\s/.test(text)) return search(text);
  const scheme = SCHEME.exec(text)?.[1]?.toLowerCase();
  const host = text.split(/[/?#]/)[0]!;
  // « localhost:3000 » looks like a scheme: a host with its port is not one
  if (scheme && !HOST.test(host)) {
    if (scheme !== 'http' && scheme !== 'https') return { ok: false, error: ONLY_WEB };
    try {
      const u = new URL(text);
      return u.hostname ? secureFirst(u) : search(text);
    } catch {
      return search(text);
    }
  }
  if (!HOST.test(host)) return search(text);
  try {
    return secureFirst(new URL(`http://${text}`));
  } catch {
    return search(text);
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
