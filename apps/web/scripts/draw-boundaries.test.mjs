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
  it('keeps the fabric adapter to the component, its entry, its contract, the canvas hook and the tests', () => {
    const p = check({
      'features/draw/editor/index.ts': "export { createFabric } from './fabric';",
      'features/draw/editor/DrawEditor.tsx': "import { createFabric } from './fabric';",
      'features/draw/editor/types.ts': "import type { FabricKit } from './fabric';",
      'features/draw/editor/useCanvas.ts': "import type { FabricKit } from './fabric';",
      'features/draw/editor/test/fake-engine.ts': "import type { FabricKit } from '../fabric';",
      'features/draw/editor/x.test.ts': "import { Y } from './fabric/images';",
      'features/draw/editor/fabric/a.ts': "import { b } from './b';",
      'features/draw/editor/tools/Pen.tsx': "import { measure } from '../fabric/ink';",
      'features/draw/editor/store/s.ts': "import { FabricEngine } from '../fabric';",
    });
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/tools\/Pen\.tsx:1: imports features\/draw\/editor\/fabric\/ink, the fabric adapter/);
    expect(p[1]).toMatch(/store\/s\.ts:1: /);
  });
});
