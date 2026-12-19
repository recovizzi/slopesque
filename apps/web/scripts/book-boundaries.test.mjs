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
        'features/book/lab/BookLab.tsx': "import { createEngine } from '@slopesque/book-reader';",
        'features/book/raster/rich.ts': "import { toBlob } from 'html-to-image';",
        'features/book/sound/encode.ts':
          "const w = new Worker(new URL('./encode.worker.ts', import.meta.url));\nimport x from 'wasm-media-encoders';",
        'features/book/housekeep.ts': "import { rawMetas } from './storage/index-db';",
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
