// Source checks of the web app (run by `pnpm lint`, so by `pnpm check`), openspec refactor-architecture:
//   1. no HTML built as text: innerHTML, insertAdjacentHTML, dangerouslySetInnerHTML (React renders the views);
//   2. (file sizes: tools/check-size.mjs, for every package of the monorepo, also run by `lint`)
//   3. no colour literal in a stylesheet outside a custom property: theme colours are tokens
//      (design/tokens/tokens.css), a feature's own colours (felt, chips, suits) are named custom properties at the top
//      of its file;
//   4. no colour literal in a .ts/.tsx file (tests aside): a colour is a token or a feature's custom property, used from
//      CSS (a class, `var(--…)`); a canvas colour lives in fx/palette.ts; `hsl(${hue} …)` computed from a hue is fine;
//   5. a stylesheet is imported by app/styles.ts only (app/dev-styles.ts for the ?kit page and the drawing lab, left out
//      of the extension's build), no component imports its own `.css`, and every `.css` file is listed once;
//   6. the library's controls, never hand-made: no <button>, <input>, <select>, <textarea>, tab role or library class
//      (`btn`…) outside design/;
//   7. no element built by hand: no document.createElement, createRoot( or new DOMParser outside named exceptions
//      (the app's root, canvas effects, flying pieces…); and lib/, design/ import nothing from features/ or app/.
//   8. a function returned by useEffectEvent is never called from a useLayoutEffect callback (eslint-plugin-react-hooks
//      does not enforce it): the effect event is for useEffect and listeners only.
//   9. the layers of design/ (tokens → primitives → composites → game: each imports only the layers above it), and
//      design/ reads neither the store nor the network (scripts/design-layers.mjs);
//  10. the component library's guardrails, found by scripts/library-rules.mjs, strict (scripts/library-check.mjs): no
//      root class of the library styled outside design/, no class styled only by another feature, layout values
//      through tokens, every export of design/index.ts in the ?kit page, in a test and used by the app, no confirm( /
//      alert( / prompt(, `as CSSProperties` only in design/, no block of declarations repeated in two stylesheets, no
//      zone that scrolls by itself outside the ScrollArea (scripts/raw-scrolls.mjs), no list whose marks a stylesheet takes off by
//      hand (a Stack as ul, or a List).
//  11. the drawing editor's boundaries (scripts/draw-boundaries.mjs): features/draw/editor/ imports only design/, lib/,
//      the packages, React, its allowed libraries and itself; fabric only in editor/fabric/, paper.js in editor/geometry/.
//  12. the document editor's boundary (scripts/richtext-boundaries.mjs): features/richtext/editor/ imports none of its
//      hosts (features/richtext/app/, features/proposals/).
//  13. the applications mode's boundary (scripts/apps-boundaries.mjs): outside features/apps/ and app/, only its public
//      files (apps/api, apps/open, apps/catalog, apps/guards, apps/testing) are imported.
//  14. « reduce motion » is read by lib/motion.ts alone (`reducedMotion()`; `useMedia` in a piece that follows it).
//  15. the card table's boundary (scripts/cards-boundaries.mjs): outside features/cards/ and app/, only its faces
//      (features/cards/faces) are imported.
//  16. the activities' and the card games' registries (scripts/registry-boundaries.mjs): the shell (app/) names no
//      activity but the chat, nor a card game; the common card table (features/cards/) names no game — each reads its
//      registry (app/activities.ts, features/cards/games.ts).
//  17. the chat's lines' boundary (scripts/chat-boundaries.mjs): features/chat/messages/ and features/chat/model.ts
//      import no other feature but the field's windows (features/pickers/); a kind of line comes by its registry.
//  18. the features' public surfaces (scripts/feature-imports.mjs): a feature imports another through its top-level files,
//      never a file inside a sub-folder, but the pairs named in CROSS_IMPORTS (what checks 11–13, 15 and 20 govern is
//      theirs).
//  19. no class left behind (scripts/orphan-classes.mjs): every class a stylesheet selects is written by a source of the
//      app (a string, a template's text or prefix), but the ones a library puts in the DOM (ORPHAN_CLASSES).
//  20. Ma Petite Histoire's boundaries (scripts/book-boundaries.mjs): three.js only through @slopesque/book-reader, which
//      only its preview, export and lab import; its raster, zip and audio libraries each in one folder; its storage,
//      export and publication by their entries; outside features/book/, only its top-level files.
//  21. the book's weight (scripts/book-weight.mjs): the engine and the reader within their gzip budget, as the engine's
//      build measured them, and neither the engine nor three in the panel's entry chunk.
// Exceptions: scripts/source-allowlist.mjs, each one named with its reason (the lists only shrink).
import fs from 'node:fs';
import path from 'node:path';
import { barrelOrderProblems, designLayerProblems } from './design-layers.mjs';
import { appsBoundaryProblems } from './apps-boundaries.mjs';
import { bookBoundaryProblems } from './book-boundaries.mjs';
import { entryChunkProblems, readWeights, weightProblems } from './book-weight.mjs';
import { cardsBoundaryProblems } from './cards-boundaries.mjs';
import { chatBoundaryProblems } from './chat-boundaries.mjs';
import { drawBoundaryProblems } from './draw-boundaries.mjs';
import { featureImportProblems } from './feature-imports.mjs';
import { libraryProblems } from './library-check.mjs';
import { measures } from './library-rules.mjs';
import { orphanClasses } from './orphan-classes.mjs';
import { rawScrolls } from './raw-scrolls.mjs';
import { protocolKeys, registryProblems } from './registry-boundaries.mjs';
import { richtextBoundaryProblems } from './richtext-boundaries.mjs';
import * as allowlist from './source-allowlist.mjs';
import {
  controlProblems,
  cssColourProblems,
  deepDesignImportProblems,
  domBuildProblems,
  effectEventProblems,
  htmlProblems,
  reducedMotionProblems,
  styleListProblems,
  tsSourceProblems,
} from './source-checks.mjs';
import { listSources } from './source-scan.mjs';

const SRC = path.resolve(import.meta.dirname, '../src');
const files = listSources(SRC);
const read = f => fs.readFileSync(path.join(SRC, f), 'utf8');

const library = measures(SRC, files);
const errors = [
  ...htmlProblems(files, read, allowlist.HTML),
  ...cssColourProblems(files, read),
  ...tsSourceProblems(files, read, allowlist),
  ...styleListProblems(files, read),
  ...controlProblems(files, read, library.controls, allowlist.CONTROLS),
  ...domBuildProblems(files, read, allowlist.DOM_BUILD),
  ...effectEventProblems(files, read),
  ...designLayerProblems(SRC, files),
  ...barrelOrderProblems(files, read),
  ...deepDesignImportProblems(files, read),
  ...reducedMotionProblems(files, read),
  ...drawBoundaryProblems(files, read),
  ...richtextBoundaryProblems(files, read),
  ...appsBoundaryProblems(files, read),
  ...cardsBoundaryProblems(files, read),
  ...registryProblems(
    files,
    read,
    protocolKeys(path.resolve(import.meta.dirname, '../../../packages/shared/src/protocol')),
  ),
  ...chatBoundaryProblems(files, read),
  ...bookBoundaryProblems(files, read),
  ...featureImportProblems(files, read, allowlist.CROSS_IMPORTS),
  ...entryChunkProblems(files, read),
  ...weightProblems(readWeights(path.resolve(import.meta.dirname, '../../../packages/book-reader/dist/reader.json'))),
  // the library's guardrails (10): every finding is an error, unless it is a named exception
  ...library.strict,
  ...libraryProblems(
    { ...library.lists, RAW_SCROLL: rawScrolls(files, read), ORPHAN_CLASSES: orphanClasses(files, read) },
    allowlist,
  ),
];

if (errors.length) {
  console.error(errors.map(e => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(
  `✓ source checks: ${files.length} files (HTML as text, colours, stylesheet imports, controls, elements built by hand, effect events, design/'s layers, the drawing and document editors', the applications mode's, the card table's, the chat's lines' and Ma Petite Histoire's boundaries, the features' public surfaces, the registries, the book's weight, the library's guardrails, the classes left behind)`,
);
