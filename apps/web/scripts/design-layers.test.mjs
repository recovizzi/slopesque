import { describe, expect, it } from 'vitest';
import { barrelOrderProblems, designLayerProblems } from './design-layers.mjs';
import { withSrc } from './test-src.mjs';

const check = files => withSrc(files, (src, list) => designLayerProblems(src, list));

describe('the layers of design/ (tokens → primitives → composites → game)', () => {
  it('accepts a layer importing itself and the layers above it, and index.ts importing all', () => {
    expect(
      check({
        'design/tokens/t.ts': 'export const t = 1;',
        'design/primitives/Button.tsx': "import { t } from '../tokens/t';\nimport { cls } from '../cls';",
        'design/composites/Modal.tsx':
          "import { Button } from '../primitives/Button';\nimport type { X } from '@slopesque/shared';",
        'design/game/Stage.tsx':
          "import { Modal } from '../composites/Modal';\nimport { Button } from '../primitives/Button';",
        'design/cls.ts': 'export const cls = 1;',
        'design/index.ts': "export { Stage } from './game/Stage';\nexport { cls } from './cls';",
      }),
    ).toEqual([]);
  });
  it('refuses an import that goes down a layer, and from cls.ts to a layer', () => {
    const p = check({
      'design/primitives/P.tsx': 'export const P = 1;',
      'design/composites/C.tsx': 'export const C = 1;',
      'design/game/G.tsx': 'export const G = 1;\n',
      'design/tokens/t.ts': "import { P } from '../primitives/P';",
      'design/primitives/Q.tsx': "import { C } from '../composites/C';",
      'design/composites/D.tsx': "import { G } from '../game/G';",
      'design/cls.ts': "import { P } from './primitives/P';",
    });
    expect(p).toHaveLength(4);
    expect(p[0]).toMatch(/design\/tokens\/t\.ts:1: tokens imports design\/primitives\/P\.tsx/);
    expect(p.every(x => /imports only the layers above it/.test(x))).toBe(true);
  });
  it('refuses a folder that is no layer', () => {
    expect(check({ 'design/misc/M.tsx': 'export const M = 1;' })[0]).toMatch(/design\/misc\/ is not a layer/);
  });
  it('refuses the store, the network and values of @slopesque/shared', () => {
    const p = check({
      'app/store.ts': 'export const useStore = 1;',
      'app/net.ts': 'export const net = 1;',
      'lib/api.ts': "export const get = () => fetch('/x');",
      'design/primitives/A.tsx': [
        "import { create } from 'zustand';",
        "import { io } from 'socket.io-client';",
        "import { useStore } from '../../app/store';",
        "import { net } from '../../app/net';",
        "import { get } from '../../lib/api';",
        "import { MAX } from '@slopesque/shared';",
        "import type { Y } from '@slopesque/shared';",
        "const r = await fetch('/z');",
      ].join('\n'),
    });
    expect(p).toHaveLength(7);
    expect(check({ 'design/primitives/W.tsx': 'const w = new WebSocket(u);' })[0]).toMatch(/calls the network/);
    expect(p.join('\n')).toMatch(/imports values of @slopesque\/shared: design\/ may import its types only/);
    expect(p.join('\n')).toMatch(/imports lib\/api\.ts \(the store or the network\)/);
  });
  it('ignores comments, tests and files outside design/', () => {
    expect(
      check({
        'design/tokens/t.ts': "// import { P } from '../primitives/P';\n/* fetch('/x') */",
        'design/primitives/P.test.tsx': "import { useStore } from '../../app/store';",
        'features/x/X.tsx': "import { create } from 'zustand';",
      }),
    ).toEqual([]);
  });
});

describe("the order of design/'s barrel", () => {
  const order = text => barrelOrderProblems(['design/index.ts'], () => text);
  it('accepts the root files, then primitives, composites and game, each by path', () => {
    expect(
      order(
        [
          "export { useNow } from './clock';",
          "export { cls } from './cls';",
          "export { A } from './primitives/A';",
          "export { Z } from './primitives/Z';",
          "export { B, type BP } from './composites/B';",
          "export {\n  C,\n  D,\n} from './game/C';",
        ].join('\n'),
      ),
    ).toEqual([]);
  });
  it('names an export that is out of order', () => {
    const p = order(
      "export { B } from './composites/B';\nexport { A } from './primitives/A';\nexport { c } from './cls';",
    );
    expect(p).toHaveLength(2);
    expect(p[0]).toMatch(/\.\/primitives\/A is exported after \.\/composites\/B/);
  });
  it('has nothing to say without a barrel', () => {
    expect(barrelOrderProblems([], () => '')).toEqual([]);
  });
});
