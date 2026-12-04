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
});
