// What a link preview reads of a page's HTML (openspec: chat-activity, Aperçu des liens): its meta tags and the card they
// make. Pure: the page is fetched by PreviewService.

const ENTITIES = new Map(Object.entries({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }));
/** A text read from a page's markup, its character references decoded in one pass (`&amp;lt;` is `&lt;`); a number
 *  that is no character is left as written. */
const decode = (s: string) =>
  s
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (ref: string, name: string) => {
      if (name[0] !== '#') return ENTITIES.get(name.toLowerCase()) ?? ref;
      const n = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ref;
    })
    .trim();

/** A tag's attributes, names in lower case (the first of a name): a value double quoted (an apostrophe inside it is
 *  text), single quoted, bare, or none. */
function attributes(tag: string) {
  const out = new Map<string, string>();
  for (const [, name, dq, sq, bare] of tag
    .replace(/^<\w+|\/?>$/g, '')
    .matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    const key = name!.toLowerCase();
    if (!out.has(key)) out.set(key, dq ?? sq ?? bare ?? '');
  }
  return out;
}

/** The meta tags of a page's head, by name (`og:title`, `twitter:image`, `description`…, lower case) with its `title`:
 *  the first of each name, its entities decoded. */
export function pageMeta(html: string) {
  const head = html.slice(0, 300_000),
    out: Record<string, string> = {};
  // a tag ends at the first `>` outside its quoted values
  for (const m of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const a = attributes(m[0]);
    const key = (a.get('property') ?? a.get('name'))?.toLowerCase();
    const content = a.get('content');
    if (key && content !== undefined && !(key in out)) out[key] = decode(content);
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1];
  if (title) out.title = decode(title);
  return out;
}

/** The card a page's meta tags make, or null when it has no title: its site (Open Graph's, else the host without
 *  « www. »), title (200 characters at most), description (300 at most) and image address (resolved against the page's
 *  `pageUrl`, null when it is no address: the preview stores the picture itself). */
export function cardFields(m: Record<string, string>, pageUrl: string) {
  const title = m['og:title'] ?? m['twitter:title'] ?? m.title;
  if (!title) return null;
  const image = m['og:image'] ?? m['twitter:image'];
  return {
    site: m['og:site_name'] ?? new URL(pageUrl).hostname.replace(/^www\./, ''),
    title: title.slice(0, 200),
    text: (m['og:description'] ?? m['twitter:description'] ?? m.description)?.slice(0, 300) ?? null,
    image: image ? absolute(image, pageUrl) : null,
  };
}

/** An address resolved against the page's, or null when it is none (the card is kept, without its image). */
function absolute(url: string, base: string) {
  try {
    return new URL(url, base).toString();
  } catch {
    return null;
  }
}
