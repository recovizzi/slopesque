// The XHTML of a book's EPUB (spec § 9.8, T-251, F-183, F-185): a page — its viewport the picture's size, the picture
// filling it, the page's words hidden from sight, its sounds and their button —, and the navigation (a minimal table
// of contents — the cover, the beginning, the end —, the landmarks, the list of pages). Every text of a player is
// escaped, and stripped of what XML cannot hold.
import type { Language } from '../schema/common.js';
import { escapeHtml } from '../html/escape.js';
import { EPUB_PATHS, fromPackage, fromPage } from './files.js';
import type { EpubImage, EpubModel, EpubPage } from './model.js';

/** Characters XML 1.0 refuses (controls, lone surrogates, U+FFFE and U+FFFF). */
const NOT_XML = /[^\t\n\r -퟿-�\u{10000}-\u{10FFFF}]/gu;

/** A text as XML text or as an attribute's value (between double quotes). */
export const xmlText = (text: string): string => escapeHtml(text.replace(NOT_XML, ''));

const WORDS: Record<Language, { play: string; stop: string; toc: string; landmarks: string; pages: string }> = {
  fr: {
    play: 'Écouter le son de la page',
    stop: 'Arrêter le son',
    toc: 'Table des matières',
    landmarks: 'Repères',
    pages: 'Pages',
  },
  en: {
    play: "Play the page's sound",
    stop: 'Stop the sound',
    toc: 'Contents',
    landmarks: 'Landmarks',
    pages: 'Pages',
  },
};
const TOC: Record<Language, { cover: string; start: string; end: string }> = {
  fr: { cover: 'Couverture', start: 'Début', end: 'Fin' },
  en: { cover: 'Cover', start: 'Beginning', end: 'End' },
};

const head = (lang: Language, title: string, more: string[]) => [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<!DOCTYPE html>',
  `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}" lang="${lang}">`,
  '<head>',
  '<meta charset="UTF-8"/>',
  `<title>${xmlText(title)}</title>`,
  ...more,
  '</head>',
];

const pct = (part: number, whole: number) => `${Math.round((part / whole) * 1e5) / 1e3}%`;

/** A page of the EPUB, around its picture as rendered. */
export function epubPageXhtml(model: EpubModel, page: EpubPage, image: EpubImage): string {
  const words = WORDS[model.lang];
  const scripted = page.sounds.length > 0;
  const lines = page.text.split('\n').filter(l => l.trim());
  const b = page.button;
  const type = page.role === 'cover-front' ? ' epub:type="cover"' : '';
  return [
    ...head(model.lang, `${model.title} — ${page.label}`, [
      `<meta name="viewport" content="width=${image.w}, height=${image.h}"/>`,
      `<link rel="stylesheet" type="text/css" href="${fromPage(EPUB_PATHS.style)}"/>`,
      ...(scripted ? [`<script src="${fromPage(EPUB_PATHS.script)}"></script>`] : []),
    ]),
    `<body${type}>`,
    `<img class="mph-picture" src="${fromPage(EPUB_PATHS.image(page, image))}" alt="${xmlText(page.label)}" width="${image.w}" height="${image.h}"/>`,
    ...(lines.length ? ['<div class="mph-text">', ...lines.map(l => `<p>${xmlText(l)}</p>`), '</div>'] : []),
    ...page.sounds.map(
      u =>
        `<audio class="mph-audio" src="${fromPage(EPUB_PATHS.sound(u.sound))}" preload="none"${u.loop ? ' loop="loop"' : ''} data-volume="${u.volume}"></audio>`,
    ),
    ...(b
      ? [
          `<button type="button" class="mph-sound" hidden="hidden" aria-label="${xmlText(words.play)}" data-stop="${xmlText(words.stop)}" style="left: ${pct(b.x, page.box.w)}; top: ${pct(b.y, page.box.h)}; width: ${pct(b.w, page.box.w)}; height: ${pct(b.h, page.box.h)};"></button>`,
        ]
      : []),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

const link = (page: EpubPage, label: string, type = '') =>
  `<li><a${type ? ` epub:type="${type}"` : ''} href="${fromPackage(EPUB_PATHS.page(page))}">${xmlText(label)}</a></li>`;

/** The navigation: the table of contents (the cover, the first interior page, the back cover), the landmarks and the
 *  list of the pages. */
export function epubNavXhtml(model: EpubModel): string {
  const words = WORDS[model.lang],
    toc = TOC[model.lang];
  const cover = model.pages[0],
    start = model.pages[1] ?? cover,
    end = model.pages[model.pages.length - 1];
  return [
    ...head(model.lang, model.title, []),
    '<body>',
    '<nav epub:type="toc" id="toc">',
    `<h1>${xmlText(words.toc)}</h1>`,
    '<ol>',
    link(cover, toc.cover),
    link(start, toc.start),
    link(end, toc.end),
    '</ol>',
    '</nav>',
    '<nav epub:type="landmarks" id="landmarks" hidden="hidden">',
    `<h2>${xmlText(words.landmarks)}</h2>`,
    '<ol>',
    link(cover, toc.cover, 'cover'),
    link(start, toc.start, 'bodymatter'),
    '</ol>',
    '</nav>',
    '<nav epub:type="page-list" id="page-list" hidden="hidden">',
    `<h2>${xmlText(words.pages)}</h2>`,
    '<ol>',
    ...model.pages.map(p => link(p, p.label)),
    '</ol>',
    '</nav>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
