// What a link preview reads of a page's HTML (openspec: chat-activity, Aperçu des liens): its meta tags and the card they
// make. Pure: the page is fetched by PreviewService.

/** A text read from a page's markup, its character references decoded. */
const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim();

/** The meta tags of a page's head, by name (`og:title`, `twitter:image`, `description`…, lower case) with its `title`:
 *  the first of each name, its entities decoded. */
export function pageMeta(html: string) {
  const head = html.slice(0, 300_000),
    out: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\s+[^>]*>/gi)) {
    const tag = m[0];
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
    if (key && content !== undefined && !(key in out)) out[key] = decode(content);
  }
  const title = /<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1];
  if (title) out.title = decode(title);
  return out;
}

/** The card a page's meta tags make, or null when it has no title: its site (Open Graph's, else the host without
 *  « www. »), title (200 characters at most), description (300 at most) and image address (resolved against the page's
 *  `pageUrl`: the preview stores the picture itself). */
export function cardFields(m: Record<string, string>, pageUrl: string) {
  const title = m['og:title'] ?? m['twitter:title'] ?? m.title;
  if (!title) return null;
  const image = m['og:image'] ?? m['twitter:image'];
  return {
    site: m['og:site_name'] ?? new URL(pageUrl).hostname.replace(/^www\./, ''),
    title: title.slice(0, 200),
    text: (m['og:description'] ?? m['twitter:description'] ?? m.description)?.slice(0, 300) ?? null,
    image: image ? new URL(image, pageUrl).toString() : null,
  };
}
