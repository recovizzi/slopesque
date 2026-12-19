// The page of a book (T-170, T-174, D-11): one pure template for the three places a book is read. `inline`: the single
// file (the reader's code and style sheet in the page, the manifest in `<script type="application/json"
// id="mph-manifest">`, its textures and sounds in `data:` addresses): it opens anywhere, `file://` and offline
// included. `files`: the site archive and the server — the reader's files and the manifest by address
// (`<meta name="mph-manifest">`, read by `fetch`): no inline script nor style, for a strict CSP. A player's text only
// ever enters escaped; the reader puts it by `textContent`. The page is returned in parts (joined, or a Blob's parts:
// never one string of the whole book, T-176). Every page names the tool (`og:site_name`), its language, the colour
// behind the book (`theme-color`) and the author and pages count a link preview may show (`twitter:label1/data1`…);
// the published one adds its addresses and its preview picture's.
import type { Language } from '../schema/common.js';
import type { BookManifest } from '../schema/manifest.js';
import { escapeHtml, scriptCode, scriptJsonParts, styleCode } from './escape.js';
import { BOOK_PAGE_IDS } from './contract.js';
import { BOOK_SITE_NAME, stageColour } from './site.js';

export { BOOK_PAGE_IDS };

/** An absolute address of the page and of its preview picture (1200 × 630 JPEG), for link previews (F-136). */
export interface BookPageLinks {
  url: string;
  image: string;
}

/** The page's icons: the tab's (a `data:` address in a single file) and Apple's 180 × 180 PNG (none: the tab's). */
export interface BookPageIcon {
  href: string;
  touch: string | null;
}

interface Common {
  manifest: BookManifest;
  icon: BookPageIcon | null;
  /** The published book's addresses (null: a file, an archive). */
  links: BookPageLinks | null;
}
export type BookPageInput =
  | (Common & { mode: 'inline'; reader: { code: string; css: string } })
  | (Common & { mode: 'files'; reader: { script: string; style: string }; manifestUrl: string });

interface Words {
  description: (author: string) => string;
  noScript: string;
  locale: string;
  cover: (title: string) => string;
  author: string;
  pages: string;
}
const WORDS: Record<Language, Words> = {
  fr: {
    description: author => `Un livre de ${author}, à feuilleter page à page.`,
    noScript: "Ce livre a besoin de JavaScript pour s'ouvrir.",
    locale: 'fr_FR',
    cover: title => `Couverture de « ${title} »`,
    author: 'Auteur',
    pages: 'Pages',
  },
  en: {
    description: author => `A book by ${author}, to leaf through page by page.`,
    noScript: 'This book needs JavaScript to open.',
    locale: 'en_US',
    cover: title => `Cover of “${title}”`,
    author: 'Author',
    pages: 'Pages',
  },
};

/** The book's pages as the app counts them: the interior ones (two a sheet), its covers aside. */
export const interiorPageCount = (m: BookManifest): number => 2 * m.sheets;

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
    meta('name', 'theme-color', stageColour(m.presentation)),
    meta('property', 'og:site_name', BOOK_SITE_NAME),
    meta('property', 'og:locale', words.locale),
    meta('property', 'og:type', 'book'),
    meta('property', 'og:title', m.title),
    meta('property', 'og:description', description),
    meta('property', 'book:author', m.author),
    ...(links
      ? [
          meta('property', 'og:url', links.url),
          meta('property', 'og:image', links.image),
          meta('property', 'og:image:type', 'image/jpeg'),
          meta('property', 'og:image:width', '1200'),
          meta('property', 'og:image:height', '630'),
          meta('property', 'og:image:alt', words.cover(m.title)),
          meta('name', 'twitter:card', 'summary_large_image'),
          meta('name', 'twitter:image:alt', words.cover(m.title)),
        ]
      : []),
    meta('name', 'twitter:label1', words.author),
    meta('name', 'twitter:data1', m.author),
    meta('name', 'twitter:label2', words.pages),
    meta('name', 'twitter:data2', String(interiorPageCount(m))),
    ...(icon === null ? [] : [`<link rel="icon" href="${escapeHtml(icon.href)}">`]),
    ...(icon?.touch ? [`<link rel="apple-touch-icon" href="${escapeHtml(icon.touch)}">`] : []),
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
