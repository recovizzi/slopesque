// The package document of a book's EPUB (spec T-250, T-255, F-181): EPUB 3 in fixed layout (`pre-paginated`,
// spreads in landscape), its metadata (title, author, the book's language, date, identifier), every file declared
// once with its type — the pictures (the front cover's as `cover-image`; the endpapers' one picture once), the sounds
// (MP3), the pages that play one as `scripted` — and the spine, each page on its side.
import { EPUB_CONTAINER, EPUB_PATHS, EPUB_SCRIPT, EPUB_STYLE, fromPackage } from './files.js';
import type { EpubImage, EpubModel, EpubPage } from './model.js';
import { epubNavXhtml, xmlText } from './xhtml.js';

const SUMMARY = {
  fr: "Un album illustré en pages fixes : chaque page est une image, et son texte est donné à part pour les lecteurs d'écran et la recherche.",
  en: 'An illustrated book in fixed pages: each page is a picture, and its text is given apart for screen readers and search.',
} as const;

const item = (id: string, path: string, type: string, properties: string[] = []) =>
  `<item id="${id}" href="${fromPackage(path)}" media-type="${type}"${properties.length ? ` properties="${properties.join(' ')}"` : ''}/>`;

const imageId = (name: string) => `img-${name}`;

/** The first page showing this page's picture (the two endpapers share theirs): where the picture is declared. */
const firstOf = (model: EpubModel, page: EpubPage) => model.pages.findIndex(p => p.picture === page.picture);

/** The package document, once every page's picture is known (`images`: by page, in the spine's order). */
export function epubPackageOpf(model: EpubModel, images: readonly EpubImage[]): string {
  if (images.length !== model.pages.length) throw new Error('epubPackageOpf: one picture a page');
  const scripted = model.sounds.length > 0;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="${model.lang}" dir="ltr">`,
    '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">',
    `<dc:identifier id="book-id">${xmlText(model.identifier)}</dc:identifier>`,
    `<dc:title>${xmlText(model.title)}</dc:title>`,
    `<dc:creator id="author">${xmlText(model.author)}</dc:creator>`,
    '<meta refines="#author" property="role" scheme="marc:relators">aut</meta>',
    `<dc:language>${model.lang}</dc:language>`,
    `<dc:date>${model.date}</dc:date>`,
    `<meta property="dcterms:modified">${model.modified}</meta>`,
    '<meta property="rendition:layout">pre-paginated</meta>',
    '<meta property="rendition:orientation">auto</meta>',
    '<meta property="rendition:spread">landscape</meta>',
    '<meta property="schema:accessMode">visual</meta>',
    '<meta property="schema:accessMode">textual</meta>',
    '<meta property="schema:accessModeSufficient">visual</meta>',
    '<meta property="schema:accessibilityHazard">none</meta>',
    `<meta property="schema:accessibilitySummary">${xmlText(SUMMARY[model.lang])}</meta>`,
    `<meta name="cover" content="${imageId(model.pages[0].picture)}"/>`,
    '</metadata>',
    '<manifest>',
    item('nav', EPUB_PATHS.nav, 'application/xhtml+xml', ['nav']),
    item('style', EPUB_PATHS.style, 'text/css'),
    ...(scripted ? [item('script', EPUB_PATHS.script, 'application/javascript')] : []),
    ...model.pages.flatMap((p, i) => [
      item(p.name, EPUB_PATHS.page(p), 'application/xhtml+xml', p.sounds.length ? ['scripted'] : []),
      ...(firstOf(model, p) === i
        ? [item(imageId(p.picture), EPUB_PATHS.image(p), 'image/jpeg', i === 0 ? ['cover-image'] : [])]
        : []),
    ]),
    ...model.sounds.map(s => item(`snd-${s.id.toLowerCase()}`, EPUB_PATHS.sound(s), 'audio/mpeg')),
    '</manifest>',
    '<spine page-progression-direction="ltr">',
    ...model.pages.map(p => `<itemref idref="${p.name}" properties="page-spread-${p.spread}"/>`),
    '</spine>',
    '</package>',
    '',
  ].join('\n');
}

/** Every file of the EPUB but `mimetype`, the pages, their pictures and the sounds: what is written once the pages
 *  are, by path (`images`: by page). */
export function epubClosingFiles(model: EpubModel, images: readonly EpubImage[]): { path: string; text: string }[] {
  return [
    { path: EPUB_PATHS.container, text: EPUB_CONTAINER },
    { path: EPUB_PATHS.package, text: epubPackageOpf(model, images) },
    { path: EPUB_PATHS.nav, text: epubNavXhtml(model) },
    { path: EPUB_PATHS.style, text: EPUB_STYLE },
    ...(model.sounds.length ? [{ path: EPUB_PATHS.script, text: EPUB_SCRIPT }] : []),
  ];
}
