// The page of a book (T-170, T-174, D-11): one pure template for the three places a book is read. `inline`: the single
// file (the reader's code and style sheet in the page, the manifest in `<script type="application/json"
// id="mph-manifest">`, its textures and sounds in `data:` addresses): it opens anywhere, `file://` and offline
// included. `files`: the site archive and the server — the reader's files and the manifest by address
// (`<meta name="mph-manifest">`, read by `fetch`): no inline script nor style, for a strict CSP. A player's text only
// ever enters escaped; the reader puts it by `textContent`. The page is returned in parts (joined, or a Blob's parts:
// never one string of the whole book, T-176).
import type { Language } from '../schema/common.js';
import type { BookManifest } from '../schema/manifest.js';
import { escapeHtml, scriptCode, scriptJsonParts, styleCode } from './escape.js';
import { BOOK_PAGE_IDS } from './contract.js';

export { BOOK_PAGE_IDS };

/** An absolute address of the page and of its preview picture (1200 × 630), for link previews (F-136). */
export interface BookPageLinks {
  url: string;
  image: string;
}

interface Common {
  manifest: BookManifest;
  /** The page's icon (a `data:` address in a single file), or none. */
  icon: string | null;
  /** The published book's addresses (null: a file, an archive). */
  links: BookPageLinks | null;
}
export type BookPageInput =
  | (Common & { mode: 'inline'; reader: { code: string; css: string } })
  | (Common & { mode: 'files'; reader: { script: string; style: string }; manifestUrl: string });

const WORDS: Record<Language, { description: (author: string) => string; noScript: string }> = {
  fr: {
    description: author => `Un livre de ${author}, à feuilleter page à page.`,
    noScript: "Ce livre a besoin de JavaScript pour s'ouvrir.",
  },
  en: {
    description: author => `A book by ${author}, to leaf through page by page.`,
    noScript: 'This book needs JavaScript to open.',
  },
};

/** What a book's page says of it when its author wrote no description. */
export const defaultDescription = (lang: Language, author: string) => WORDS[lang].description(author);

const meta = (attribute: 'name' | 'property', key: string, value: string) =>
  `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`;

/** The page of the book, in parts. */
export function bookPage(input: BookPageInput): string[] {
  const { manifest: m, icon, links } = input;
  const words = WORDS[m.lang];
  const title = escapeHtml(m.title),
    description = m.presentation.description.trim() || words.description(m.author);
  const head = [
    '<!doctype html>',
    `<html lang="${m.lang}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    `<title>${title}</title>`,
    meta('name', 'description', description),
    meta('name', 'author', m.author),
    meta('property', 'og:type', 'book'),
    meta('property', 'og:title', m.title),
    meta('property', 'og:description', description),
    meta('property', 'book:author', m.author),
    ...(links
      ? [
          meta('property', 'og:url', links.url),
          meta('property', 'og:image', links.image),
          meta('property', 'og:image:width', '1200'),
          meta('property', 'og:image:height', '630'),
          meta('name', 'twitter:card', 'summary_large_image'),
        ]
      : []),
    ...(icon === null ? [] : [`<link rel="icon" href="${escapeHtml(icon)}">`]),
    input.mode === 'inline'
      ? `<style>${styleCode(input.reader.css)}</style>`
      : `<link rel="stylesheet" href="${escapeHtml(input.reader.style)}">`,
    ...(input.mode === 'files' ? [meta('name', BOOK_PAGE_IDS.manifest, input.manifestUrl)] : []),
    '</head>',
    '<body>',
    `<main id="${BOOK_PAGE_IDS.root}" aria-label="${title}"></main>`,
    `<noscript>${escapeHtml(words.noScript)}</noscript>`,
  ].join('\n');
  if (input.mode === 'files')
    return [`${head}\n<script src="${escapeHtml(input.reader.script)}" defer></script>\n</body>\n</html>\n`];
  return [
    `${head}\n<script type="application/json" id="${BOOK_PAGE_IDS.manifest}">`,
    ...scriptJsonParts(m),
    `</script>\n<script>`,
    scriptCode(input.reader.code),
    '</script>\n</body>\n</html>\n',
  ];
}
