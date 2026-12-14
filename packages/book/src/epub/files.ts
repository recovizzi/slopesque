// The files of a book's EPUB and where they sit (spec § 9.8, T-250): `mimetype` first (stored, never compressed —
// the zip's affair, the web's), the container naming the package, then everything under `EPUB/`: the package
// document, the navigation, the style sheet, the sound button's script, a page's XHTML and its picture, the sounds.
import type { EpubImage, EpubPage, EpubSound } from './model.js';

export const EPUB_MIMETYPE = 'application/epub+zip';

const ROOT = 'EPUB';

/** The paths of the files, from the zip's root. */
export const EPUB_PATHS = {
  mimetype: 'mimetype',
  container: 'META-INF/container.xml',
  package: `${ROOT}/package.opf`,
  nav: `${ROOT}/nav.xhtml`,
  style: `${ROOT}/css/book.css`,
  script: `${ROOT}/js/sound.js`,
  page: (p: Pick<EpubPage, 'name'>) => `${ROOT}/pages/${p.name}.xhtml`,
  image: (p: Pick<EpubPage, 'name'>, image: Pick<EpubImage, 'type'>) =>
    `${ROOT}/images/${p.name}.${image.type === 'png' ? 'png' : 'jpg'}`,
  sound: (s: Pick<EpubSound, 'id'>) => `${ROOT}/audio/${s.id.toLowerCase()}.mp3`,
} as const;

/** A path as the package (under `EPUB/`) names it. */
export const fromPackage = (path: string): string => path.slice(ROOT.length + 1);
/** A path as a page (under `EPUB/pages/`) names it. */
export const fromPage = (path: string): string => `../${fromPackage(path)}`;

export const EPUB_CONTAINER = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">',
  '<rootfiles>',
  `<rootfile full-path="${EPUB_PATHS.package}" media-type="application/oebps-package+xml"/>`,
  '</rootfiles>',
  '</container>',
  '',
].join('\n');

/** The pages' style: the picture fills the page (its viewport is the picture's size), the words are there for screen
 *  readers and search but never seen, the sound button is a small round mark (▶, ■ while it plays). */
export const EPUB_STYLE = `@page { margin: 0; }
html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }
body { position: relative; }
.mph-picture { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
.mph-text {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0;
  overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap;
}
.mph-sound {
  position: absolute; margin: 0; padding: 0; border: 0; border-radius: 50%; cursor: pointer;
  background: rgba(255, 255, 255, 0.8); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.3);
}
.mph-sound::before {
  content: ''; position: absolute; left: 38%; top: 28%; width: 34%; height: 44%;
  background: #333; clip-path: polygon(0 0, 100% 50%, 0 100%);
}
.mph-sound[aria-pressed='true']::before { left: 32%; top: 32%; width: 36%; height: 36%; clip-path: none; }
.mph-sound[hidden] { display: none; }
`;

/** The sound button's script (an EPUB reader that runs no script shows no button: it stays hidden). A touch plays the
 *  page's sounds from their start — an ambience loops, an effect plays once —, another stops them; nothing plays
 *  before (no autoplay), and leaving the page stops them. */
export const EPUB_SCRIPT = `(function () {
  'use strict';
  function wire() {
    var button = document.querySelector('.mph-sound');
    if (!button) return;
    var sounds = Array.prototype.slice.call(document.querySelectorAll('audio.mph-audio'));
    var play = button.getAttribute('aria-label');
    var stop = button.getAttribute('data-stop');
    function show(on) {
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.setAttribute('aria-label', on ? stop : play);
    }
    function halt() {
      sounds.forEach(function (a) { a.pause(); a.currentTime = 0; });
      show(false);
    }
    sounds.forEach(function (a) {
      var v = parseFloat(a.getAttribute('data-volume'));
      if (isFinite(v)) a.volume = Math.min(1, Math.max(0, v));
      a.addEventListener('ended', function () {
        if (sounds.every(function (s) { return s.paused || s.ended; })) show(false);
      });
    });
    button.addEventListener('click', function () {
      if (button.getAttribute('aria-pressed') === 'true') return halt();
      sounds.forEach(function (a) {
        a.currentTime = 0;
        var p = a.play();
        if (p && p.catch) p.catch(function () { show(false); });
      });
      show(true);
    });
    window.addEventListener('pagehide', halt);
    document.addEventListener('visibilitychange', function () { if (document.hidden) halt(); });
    show(false);
    button.removeAttribute('hidden');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
})();
`;
