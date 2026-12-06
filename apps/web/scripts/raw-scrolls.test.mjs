import { describe, expect, it } from 'vitest';
import { rawScrolls } from './raw-scrolls.mjs';

const scan = files => rawScrolls(Object.keys(files), f => files[f]);

describe('zones that scroll by themselves', () => {
  it('finds overflow auto / scroll / overlay in a stylesheet, per selector', () => {
    const found = scan({
      'features/x/x.css': '.a, .b { overflow-y: auto; }\n.c { overflow: scroll }\n.d { overflow-x: overlay }',
    });
    expect(Object.keys(found['features/x/x.css'])).toEqual(['.a', '.b', '.c', '.d']);
    expect(found['features/x/x.css']['.a'][0]).toMatch(/^features\/x\/x\.css:1: .*scrolls by itself/);
    expect(found['features/x/x.css']['.c'][0]).toMatch(/:2: /);
  });
  it('finds a scrolling style written in a .tsx, comments left out', () => {
    const found = scan({
      'features/x/X.tsx': "const a = <div style={{ overflowY: 'auto' }} />;\n// style={{ overflow: 'scroll' }}\n",
    });
    expect(Object.keys(found['features/x/X.tsx'])).toEqual(["overflowY: 'auto'"]);
    expect(found['features/x/X.tsx']["overflowY: 'auto'"][0]).toMatch(/X\.tsx:1: /);
  });
  it('accepts hidden, visible, clip, the ScrollArea stylesheet itself and the tests', () => {
    expect(
      scan({
        'features/x/x.css': '.a { overflow: hidden } .b { overflow-x: clip } .c { overflow: visible }',
        'design/composites/scroll-area.css': '.scroll-area { overflow: auto }',
        'features/x/X.test.tsx': "const s = { overflow: 'auto' };",
        'features/x/X.tsx': "const s = { overflow: 'hidden' };",
      }),
    ).toEqual({});
  });
});
