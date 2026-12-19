// Check 20 of check-source.mjs: Ma Petite Histoire's boundaries (openspec add-book-app, design « Frontières »), on the
// model of draw-boundaries.mjs. The app (features/book/) is one feature; what is heavy or fragile stays in one folder:
//  1. three.js is never imported by the web app: only @slopesque/book-reader holds it;
//  2. @slopesque/book-reader only from features/book/preview/ (the 3D preview, a dynamic import), features/book/export/
//     (the standalone reader as text) and features/book/lab/ (?book-lab) — but its stylesheets, from the one list of
//     stylesheets (app/styles.ts); its lab's tools (@slopesque/book-reader/lab) from features/book/lab/ alone;
//  3. the DOM rasterising library only from features/book/raster/;
//  4. features/book/page/ (the editors' host) imports none of preview/, export/, publish/, storage/;
//  5. storage/, export/, publish/ are imported through their entry (`index.ts`) only, from outside them — but the
//     housekeeping (features/book/housekeep.ts, a chunk of its own the apps' registry loads), which reads the index's
//     database alone (storage/index-db.ts);
//  6. fflate only in features/book/storage/ (the `.mph`) and features/book/export/ (zips, EPUB), and lib/zip.ts (the
//     streaming zip writer they share) — nowhere else, in or out of the book;
//  7. the audio encoder (its worker, its .wasm) only in features/book/sound/;
//  8. outside features/book/, only its top-level files are imported (BookApp.tsx, the registry's entry; the
//     housekeeping) — and its lab, by the development entry (main.tsx). Stylesheets (app/styles.ts) are left out;
//  9. the PDF writer (@slopesque/book/pdf) only from features/book/export/, by a dynamic `import()` (its types
//     statically): it loads at the first PDF;
// 10. the studio (features/book/studio/) is a screen: inside the book, only its own files and the book's top-level ones
//     (Library.tsx loads it) import it — « Terminer », « Publier », the home and the pieces they share (parts/) work on
//     the open book's session (features/book/session/), which imports none of these screens.
// The tests may reach inside (rules 2, 4, 5, 8: they mock what the app loads); never for the libraries (1, 3, 6, 7, 9)
// nor for the studio (10: a test of an output opens a session, not the studio).
import { importsOf } from './draw-boundaries.mjs';
import { lineOf, stripTs } from './source-scan.mjs';

const BOOK = 'features/book';
const READER = '@slopesque/book-reader';
const READER_MAY = ['preview', 'export', 'lab'].map(d => `${BOOK}/${d}`);
/** The engine's tools of the lab: the development's lab alone loads them. */
const READER_LAB = { spec: `${READER}/lab`, may: `${BOOK}/lab` };
/** The one list of stylesheets: it may take the reader's sheets (no code). */
const STYLES = 'app/styles.ts';
/** The libraries that turn DOM into a picture (the rich layers' raster). */
const RASTER_LIBS = ['html-to-image', 'modern-screenshot', 'dom-to-image', 'dom-to-image-more', 'html2canvas'];
/** The audio encoders (MP3), their worker and their wasm. */
const ENCODER_LIBS = ['wasm-media-encoders', 'lamejs', '@breezystack/lamejs'];
const ENTRIES = ['storage', 'export', 'publish'].map(d => `${BOOK}/${d}`);
/** What the housekeeping may read of storage/ (no model, no store: its chunk stays small). */
const HOUSEKEEP = { file: `${BOOK}/housekeep.ts`, may: `${BOOK}/storage/index-db` };
/** The one place outside the book that imports fflate (and its test). */
const ZIP_LIB = ['lib/zip.ts', 'lib/zip.test.ts'];
const PAGE = `${BOOK}/page`;
const PAGE_NEVER = ['preview', 'export', 'publish', 'storage'].map(d => `${BOOK}/${d}`);
const DEV_ENTRY = { file: 'main.tsx', may: `${BOOK}/lab` };
const STUDIO = `${BOOK}/studio`;
const SESSION = `${BOOK}/session`;
/** The screens the session never imports. */
const SCREENS = ['studio', 'finish', 'publish', 'home', 'parts'].map(d => `${BOOK}/${d}`);
const PDF = { spec: '@slopesque/book/pdf', may: `${BOOK}/export` };
/** The lines of `text` that import the PDF writer's values statically (not its types alone, not `import()`). */
const STATIC_PDF = /^[ \t]*(?:import|export)(?![ \t]+type\b)[^'";]*?\bfrom[ \t]*['"]@slopesque\/book\/pdf['"]/gm;
const staticPdfLines = text => {
  const code = stripTs(text);
  return [...code.matchAll(STATIC_PDF)].map(m => lineOf(code, m.index));
};

const within = (target, root) => target === root || target.startsWith(`${root}/`);
const isTest = f => /\.test\.tsx?$/.test(f);
/** A file at the book's top level (features/book/<file>). */
const topOfBook = f => within(f, BOOK) && !f.slice(BOOK.length + 1).includes('/');
/** A bare import's package: `three/addons/x` → three, `@slopesque/book-reader/iife` → @slopesque/book-reader. */
const packageOf = spec =>
  spec
    .split('/')
    .slice(0, spec.startsWith('@') ? 2 : 1)
    .join('/');
const isEncoder = spec =>
  ENCODER_LIBS.includes(packageOf(spec)) || /\.wasm(\?|$)/.test(spec) || /encode\.worker/.test(spec);

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function bookBoundaryProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f)) continue;
    const test = isTest(f),
      inBook = within(f, BOOK);
    const text = read(f);
    if (within(f, PDF.may) && !test)
      for (const line of staticPdfLines(text))
        out.push(`${f}:${line}: imports ${PDF.spec} statically: \`await import()\` it (it loads at the first PDF)`);
    for (const { spec, line, target } of importsOf(f, text)) {
      const where = `${f}:${line}`;
      const pkg = target ? null : packageOf(spec);
      if (pkg === 'three') out.push(`${where}: imports ${spec}: three.js is @slopesque/book-reader's alone`);
      if (pkg === READER && !test && !READER_MAY.some(d => within(f, d)) && !(f === STYLES && spec.endsWith('.css')))
        out.push(`${where}: imports ${spec}: only ${READER_MAY.join('/, ')}/ may (the engine loads on demand)`);
      if (spec === READER_LAB.spec && !test && !within(f, READER_LAB.may))
        out.push(`${where}: imports ${spec}: the lab's tools are ${READER_LAB.may}/'s alone (development only)`);
      if (pkg && RASTER_LIBS.includes(pkg) && !within(f, `${BOOK}/raster`))
        out.push(`${where}: imports ${spec}: the DOM's raster is ${BOOK}/raster/'s alone`);
      if (pkg === 'fflate' && !ZIP_LIB.includes(f) && !ENTRIES.slice(0, 2).some(d => within(f, d)))
        out.push(`${where}: imports fflate: only ${BOOK}/storage/, ${BOOK}/export/ and ${ZIP_LIB[0]} may`);
      if (isEncoder(spec) && (inBook || pkg) && !within(f, `${BOOK}/sound`))
        out.push(`${where}: imports ${spec}: the audio encoder is ${BOOK}/sound/'s alone`);
      if (spec === PDF.spec && !within(f, PDF.may))
        out.push(`${where}: imports ${spec}: the PDF writer is ${PDF.may}/'s alone`);
      if (target && inBook && within(target, STUDIO) && !within(f, STUDIO) && !topOfBook(f))
        out.push(`${where}: imports ${target}: the studio is a screen: only ${STUDIO}/ and the book's top level may`);
      const screen = target && within(f, SESSION) && SCREENS.find(d => within(target, d));
      if (screen) out.push(`${where}: imports ${target}: the session (${SESSION}/) never imports ${screen}/`);
      if (!target || target.endsWith('.css') || test) continue;
      if (within(f, PAGE)) {
        const never = PAGE_NEVER.find(d => within(target, d));
        if (never) out.push(`${where}: imports ${target}: the editors' host (${PAGE}/) never imports ${never}/`);
      }
      const entry = ENTRIES.find(e => within(target, e) && !within(f, e));
      const light = f === HOUSEKEEP.file && target === HOUSEKEEP.may;
      if (entry && target !== entry && target !== `${entry}/index` && !light)
        out.push(`${where}: imports ${target}: from outside ${entry}/, import its entry (${entry}) only`);
      if (!inBook && within(target, BOOK)) {
        const top = target.slice(BOOK.length + 1);
        const dev = f === DEV_ENTRY.file && within(target, DEV_ENTRY.may);
        if (top.includes('/') && !dev)
          out.push(`${where}: imports ${target}: outside ${BOOK}/, only its top-level files (${BOOK}/<file>)`);
      }
    }
  }
  return out;
}
