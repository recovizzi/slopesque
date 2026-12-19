import { describe, expect, it } from 'vitest';
import { drawBoundaryProblems } from './draw-boundaries.mjs';

const check = files => drawBoundaryProblems(Object.keys(files), f => files[f]);

describe("the drawing editor's boundaries", () => {
  it('accepts the library, lib/, the packages, React, its libraries and its own files', () => {
    expect(
      check({
        'features/draw/editor/DrawEditor.tsx': [
          "import { useState } from 'react';",
          "import { createStore } from 'zustand';",
          "import { Button } from '../../../design';",
          "import { clamp } from '../../../lib/math';",
          "import { FULL_PROFILE } from '@slopesque/draw';",
          "import type { DrawEngine } from './engine/types';",
          "export { x } from './tools/registry';",
        ].join('\n'),
        'features/draw/editor/fabric/scene.ts': "import { Canvas } from 'fabric';\nimport { Path } from 'fabric/es';",
        'features/draw/editor/geometry/booleans.ts': "const paper = await import('paper-core');",
        'features/draw/editor/store.test.tsx':
          "import { it } from 'vitest';\nimport { render } from '@testing-library/react';",
      }),
    ).toEqual([]);
  });
  it('refuses the shell, another feature, the app and other packages', () => {
    const p = check({
      'features/draw/editor/Overlay.tsx': [
        "import { useStore } from '../../../app/store';",
        "import { openApp } from '../../apps/open';",
        "import { saveProject } from '../app/storage/projects';",
        "import confetti from 'canvas-confetti';",
        "// import { x } from '../../chat/x';",
      ].join('\n'),
      'features/draw/editor/x.ts': "import { render } from '@testing-library/react';",
    });
    expect(p).toHaveLength(5);
    expect(p[0]).toMatch(/^features\/draw\/editor\/Overlay\.tsx:1: .* app\/store/);
    expect(p[2]).toMatch(/features\/draw\/app\/storage\/projects/);
    expect(p[3]).toMatch(/canvas-confetti/);
    expect(p[4]).toMatch(/x\.ts:1: .*@testing-library\/react/);
  });
  it('keeps fabric in the adapter and paper.js in the geometry', () => {
    const p = check({
      'features/draw/editor/tools/shapes.tsx': "import { Rect } from 'fabric';",
      'features/draw/app/export/still.ts': "import { StaticCanvas } from 'fabric';",
      'features/draw/editor/fabric/booleans.ts': "import paper from 'paper';",
    });
    expect(p).toHaveLength(3);
    expect(p.every(x => /outside features\/draw\/editor\/(fabric|geometry)\//.test(x))).toBe(true);
  });
  it("lets a host import the editor's entry only (its stylesheets and tests left out)", () => {
    const p = check({
      'features/draw/app/A.tsx':
        "import { DrawEditor } from '../editor';\nimport { x } from '../editor/import/picture';",
      'features/draw/lab/L.tsx': "import { DrawEditor } from '../editor';",
      'features/draw/app/A.test.tsx': "vi.mock('../editor/import/svg', () => ({}));",
      'app/styles.ts': "import '../features/draw/editor/editor.css';",
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/^features\/draw\/app\/A\.tsx:2: .*the editor's entry only/);
  });
  it('keeps the bundled fonts behind their entry, free of the features and the shell', () => {
    const p = check({
      'features/richtext/view/V.tsx': "import { loadFonts } from '../../../fonts';",
      'features/book/B.tsx': "import { FONTS } from '../../fonts/index';",
      'features/draw/editor/tools/text.tsx': "import { FONTS } from '../../../../fonts';",
      'features/book/C.tsx': "import { loadFonts } from '../../fonts/load';",
      'features/draw/editor/fabric/text.ts': "import { fontStack } from '../../../../fonts/families';",
      'fonts/families.ts': "import { ENTRIES } from './entries';\nimport { formatBytes } from '../lib/bytes';",
      'fonts/load.ts': "import { useStudio } from '../features/book/studio/session/state';",
      'fonts/match.ts': "import { useApp } from '../app/store';",
      'fonts/fonts.test.ts': "import { FontLoader } from './load';",
      'features/draw/editor/fonts/measure.test.ts': "import { drawFonts } from '../../../../fonts/load';",
    });
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/^features\/book\/C\.tsx:1: imports fonts\/load inside the bundled fonts/);
    expect(p[1]).toMatch(/^features\/draw\/editor\/fabric\/text\.ts:1: .*fonts\/families inside the bundled fonts/);
    expect(p[2]).toMatch(/^fonts\/load\.ts:1: .*neither a feature nor the shell/);
    expect(p[3]).toMatch(/^fonts\/match\.ts:1: .*neither a feature nor the shell/);
  });
  it('keeps the fabric adapter to the component, its entry and the tests', () => {
    const p = check({
      'features/draw/editor/index.ts': "export { createFabric } from './fabric';",
      'features/draw/editor/DrawEditor.tsx': "import { createFabric } from './fabric';",
      'features/draw/editor/types.ts': "import type { FabricKit } from './fabric';",
      'features/draw/editor/test/fake-engine.ts': "import { createFabric } from '../fabric';",
      'features/draw/editor/x.test.ts': "import { Y } from './fabric/images';",
      'features/draw/editor/fabric/a.ts': "import { b } from './b';",
      'features/draw/editor/tools/Pen.tsx': "import { measure } from '../fabric/ink';",
      'features/draw/editor/store/s.ts': "import { FabricEngine } from '../fabric';",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(/types\.ts:1: imports features\/draw\/editor\/fabric, the fabric adapter/);
    expect(p[1]).toMatch(/tools\/Pen\.tsx:1: imports features\/draw\/editor\/fabric\/ink, the fabric adapter/);
    expect(p[2]).toMatch(/store\/s\.ts:1: /);
  });

  it("imports the app's export/ and storage/ through their entry only (the housekeeping's chunk, tests and styles aside)", () => {
    const p = check({
      'features/draw/app/ProjectEditor.tsx': [
        "import { ExportButton } from './export';",
        "import { MEMORY_ONLY } from './storage';",
        "import { ExportButton as B } from './export/ExportButton';",
        "import { MemoryProjects } from './storage/memory';",
      ].join('\n'),
      'features/draw/app/storage/device.ts': "import { MAX_PROJECTS } from './rules';",
      'features/draw/app/export/Cards.tsx': "import { useStore } from '../../../../app/store';",
      'features/apps/registry.ts': "const h = () => import('../draw/app/storage/housekeep');",
      'features/draw/app/ProjectEditor.test.tsx': "import { MemoryProjects } from './storage/memory';",
      'app/styles.ts': "import '../features/draw/app/export/export.css';",
    });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/ProjectEditor\.tsx:3: .*export\/ExportButton.*features\/draw\/app\/export\)/);
    expect(p[1]).toMatch(/ProjectEditor\.tsx:4: .*storage\/memory/);
  });
});
