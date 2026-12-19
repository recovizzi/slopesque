import { describe, expect, it } from 'vitest';
import { bookBoundaryProblems } from './book-boundaries.mjs';

const check = files => bookBoundaryProblems(Object.keys(files), f => files[f]);

describe("Ma Petite Histoire's boundaries", () => {
  it('accepts the app as it should be', () => {
    expect(
      check({
        'features/book/BookApp.tsx': "import { booksOf } from './storage';\nimport { Library } from './Library';",
        'features/book/home/Home.tsx':
          "import { MEMORY_ONLY } from '../storage';\nimport { x } from '../export/index';",
        'features/book/storage/mph-zip.ts': "import { Zip } from 'fflate';\nimport { BookFiles } from './files';",
        'features/book/export/epub.ts': "import { zipSync } from 'fflate';",
        'features/book/preview/Preview.tsx': "const engine = await import('@slopesque/book-reader');",
        'features/book/export/reader.ts': "import reader from '@slopesque/book-reader/iife?raw';",
        'features/book/export/pdf.ts':
          "import type { PdfPage } from '@slopesque/book/pdf';\nconst { pdfWriter } = await import('@slopesque/book/pdf');",
        'features/book/lab/BookLab.tsx':
          "import { createEngine } from '@slopesque/book-reader';\nimport { labPasses } from '@slopesque/book-reader/lab';",
        'features/book/raster/rich.ts': "import { toBlob } from 'html-to-image';",
        'features/book/sound/encode.ts':
          "const w = new Worker(new URL('./encode.worker.ts', import.meta.url));\nimport x from 'wasm-media-encoders';",
        'features/book/housekeep.ts': "import { rawMetas } from './storage/index-db';",
        'features/book/Library.tsx': "const Studio = lazy(() => import('./studio/Studio'));",
        'features/book/test-chunks.ts': "await import('./studio/Studio');",
        'features/book/studio/Studio.tsx':
          "import { openSession } from '../session/live';\nimport { Finish } from '../finish/Finish';",
        'features/book/finish/Presentation.tsx':
          "import { setBook } from '../session/structure';\nimport { PageTurnChoice } from '../parts/PageTurn';",
        'features/book/finish/finish.test.tsx': "import { createSession } from '../session/live';",
        'features/book/session/types.ts': "import type { PrintFilter } from '../print-check/report';",
        'features/apps/registry.ts':
          "const a = () => import('../book/BookApp');\nconst b = () => import('../book/housekeep');",
        'main.tsx': "const lab = await import('./features/book/lab/BookLab');",
        'app/styles.ts': "import '../features/book/home/home.css';\nimport '@slopesque/book-reader/control.css';",
      }),
    ).toEqual([]);
  });

  it('keeps three.js out of the web app, and the engine in the preview, the export and the lab', () => {
    const p = check({
      'features/book/studio/Studio.tsx': "import * as THREE from 'three';\nimport { x } from '@slopesque/book-reader';",
      'features/draw/app/x.ts': "import { OrbitControls } from 'three/addons/controls/OrbitControls.js';",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(/Studio\.tsx:1: .*three\.js/);
    expect(p[1]).toMatch(/Studio\.tsx:2: .*book-reader/);
    expect(p[2]).toMatch(/draw\/app\/x\.ts:1: .*three/);
    // the reader's stylesheets only from the one list of stylesheets, never its code
    const css = check({
      'app/styles.ts': "import '@slopesque/book-reader';",
      'features/book/studio/x.ts': "import '@slopesque/book-reader/control.css';",
    });
    expect(css).toHaveLength(2);
  });

  it("keeps the engine's lab tools in the lab", () => {
    const p = check({
      'features/book/preview/Preview.tsx': "const { labPasses } = await import('@slopesque/book-reader/lab');",
      'features/book/preview/preview.test.tsx': "vi.mock('@slopesque/book-reader/lab');",
      'features/book/lab/LabStats.tsx': "import { engineNumbers } from '@slopesque/book-reader/lab';",
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/Preview\.tsx:1: .*book-reader\/lab.*features\/book\/lab\/'s alone/);
  });

  it('keeps the raster library, fflate and the encoder in their folders', () => {
    const p = check({
      'features/book/page/rich.ts': "import { toPng } from 'modern-screenshot';",
      'features/book/home/zip.ts': "import { zipSync } from 'fflate';",
      'features/book/studio/sound.ts': "import enc from 'wasm-media-encoders';\nimport w from './mp3.wasm?url';",
      'features/chat/x.ts': "import { toBlob } from 'html-to-image';",
      'features/chat/zip.ts': "import { zipSync } from 'fflate';",
      'lib/zip.ts': "import { Zip } from 'fflate';",
    });
    expect(p).toHaveLength(6);
    expect(p.filter(x => /raster/.test(x))).toHaveLength(2);
    expect(p.filter(x => /fflate/.test(x))).toHaveLength(2);
    expect(p.some(x => x.startsWith('lib/zip.ts'))).toBe(false);
    expect(p.filter(x => /encoder/.test(x))).toHaveLength(2);
  });

  it("keeps the editors' host off the preview, the export, the publication and the storage", () => {
    const p = check({
      'features/book/page/host.tsx': [
        "import { x } from '../storage';",
        "import { y } from '../publish';",
        "import { z } from '../preview/Preview';",
        "import { BOOK_PAGE_PROFILE } from './profile';",
      ].join('\n'),
    });
    expect(p).toHaveLength(3);
    expect(p.every(x => /never imports/.test(x))).toBe(true);
  });

  it('enters storage/, export/ and publish/ by their entry only, but the housekeeping', () => {
    const p = check({
      'features/book/home/Home.tsx': "import { TreeBooks } from '../storage/books';",
      'features/book/studio/Bar.tsx': "import { html } from '../export/html';\nimport { send } from '../publish/send';",
      'features/book/housekeep.ts':
        "import { rawMetas } from './storage/index-db';\nimport { x } from './storage/books';",
      'features/book/home/home.test.tsx': "import { make } from '../storage/test-support';",
    });
    expect(p).toHaveLength(4);
    expect(p[3]).toMatch(/housekeep\.ts:2: .*storage\/books/);
  });

  it('lets the other features import its top-level files only', () => {
    const p = check({
      'features/apps/registry.ts': "const h = () => import('../book/storage/housekeep');",
      'features/chat/x.ts': "import { Home } from '../book/home/Home';",
      'app/x.tsx': "import { x } from '../features/book/lab/BookLab';",
      'features/chat/x.test.ts': "import { Home } from '../book/home/Home';",
    });
    expect(p).toHaveLength(4);
    expect(p.every(x => /only its top-level files|its entry/.test(x))).toBe(true);
  });

  it('keeps the studio a screen: no other folder of the book imports it, and the session imports no screen', () => {
    const p = check({
      'features/book/finish/Outputs.tsx': "import { useStudio } from '../studio/session/state';",
      'features/book/publish/test-studio.tsx': "import { Studio } from '../studio/Studio';",
      'features/book/parts/PageTurn.tsx': "import { editPlan } from '../studio/sounds/model';",
      'features/book/session/structure.ts':
        "import { x } from '../finish/context';\nimport { y } from '../parts/PageTurn';",
      'features/book/session/live.ts': "import type { BookStore } from '../storage';",
    });
    expect(p).toHaveLength(5);
    expect(p[0]).toMatch(/finish\/Outputs\.tsx:1: .*studio is a screen/);
    expect(p[1]).toMatch(/publish\/test-studio\.tsx:1: .*studio is a screen/);
    expect(p[2]).toMatch(/parts\/PageTurn\.tsx:1: .*studio is a screen/);
    expect(p[3]).toMatch(/session\/structure\.ts:1: .*never imports features\/book\/finish/);
    expect(p[4]).toMatch(/session\/structure\.ts:2: .*never imports features\/book\/parts/);
  });

  it('loads the PDF writer on demand, from the export only', () => {
    const p = check({
      'features/book/export/pdf.ts': "// the PDF\n\nimport { pdfWriter } from '@slopesque/book/pdf';",
      'features/book/studio/Bar.tsx': "const pdf = await import('@slopesque/book/pdf');",
      'features/book/export/pdf.test.ts': "import { pdfWriter } from '@slopesque/book/pdf';",
    });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/export\/pdf\.ts:3: .*statically/);
    expect(p[1]).toMatch(/Bar\.tsx:1: .*export\/'s alone/);
  });
});
