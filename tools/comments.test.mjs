// @ts-check
// `pnpm test:tools`: the comment check finds history in comments only, never in strings or code.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { commentsOf, historyIn } from './comments.mjs';

const rules = (/** @type {string} */ file, /** @type {string} */ src) => historyIn(file, src).map(h => h.rule);

describe('commentsOf', () => {
  it('reads line and block comments with their lines', () => {
    const c = commentsOf('a(); // one\n/* two\n three */\nb();');
    assert.deepEqual(c, [
      { line: 1, text: ' one' },
      { line: 2, text: ' two' },
      { line: 3, text: ' three ' },
    ]);
  });
  it('skips strings, templates and regular expressions', () => {
    const src = [
      'const a = "// APPS-001";',
      "const b = 'x // y';",
      'const c = `\n// ARCH-004\n`;',
      'const d = /\\/\\/ jalon/;',
    ].join('\n');
    assert.deepEqual(commentsOf(src), []);
  });
  it('lets a quote end with its line (an apostrophe in JSX text)', () => {
    assert.deepEqual(commentsOf("<p>don't</p>\n// real"), [{ line: 2, text: ' real' }]);
  });
  it('reads only block comments in CSS', () => {
    assert.deepEqual(commentsOf('a { background: url(//x) } /* c */', true), [{ line: 1, text: ' c ' }]);
  });
});

describe('historyIn', () => {
  it('finds task and audit identifiers', () => {
    assert.deepEqual(rules('a.ts', '// see APPS-004\n/** fixed in A4-236 */'), ['task-id', 'audit-id']);
  });
  it('finds a round or a wave, but not in the card games', () => {
    assert.deepEqual(rules('apps/web/src/a.ts', '// round 3'), ['round']);
    assert.deepEqual(rules('apps/web/src/features/cards/tarot/a.ts', '// round 3'), []);
    assert.deepEqual(rules('a.ts', '// waves 2 and 3'), ['round']);
  });
  it('finds a milestone, the mockup repository and a « Moved from » header', () => {
    assert.deepEqual(rules('a.ts', '// jalon 4'), ['milestone']);
    assert.deepEqual(rules('a.ts', '// ported from semicirculardisk'), ['mockup-repo']);
    assert.deepEqual(rules('a.ts', "import x from '@scd/y'; // @scd/y"), ['mockup-repo']);
    assert.deepEqual(rules('a.ts', '// Moved from apps/web/src/old.ts'), ['moved-from']);
    assert.deepEqual(rules('a.ts', '// the chat moved from the drawer to the stage'), []);
  });
  it('finds round identifiers and section references, and lets the F-, T- and D- spec identifiers through', () => {
    assert.deepEqual(rules('a.ts', '// R2B-04 and R5-01'), ['round-id']);
    assert.deepEqual(rules('a.ts', '// round r4'), ['round-n']);
    assert.deepEqual(rules('a.ts', '// spec § 5.4'), ['section-ref']);
    assert.deepEqual(rules('a.ts', '// spec F-102, T-150 and D-13'), []);
  });
  it('finds an openspec task number, not a requirement identifier', () => {
    assert.deepEqual(rules('a.ts', '// task 7.11 and tâche 4.6'), ['task-number']);
    assert.deepEqual(rules('a.ts', '// (add-draw-app 4.6)'), ['task-number']);
    assert.deepEqual(rules('a.ts', '// (openspec add-draw-app, design.md), T-150'), []);
  });
  it('finds a dated comment, but not the duel measures', () => {
    assert.deepEqual(rules('a.ts', '// reviewed 2026-11-20'), ['date']);
    assert.deepEqual(rules('packages/engines/tools/x-duel.mjs', '// Measured on 2026-11-20'), []);
  });
  it('lets a rule of the openspec changes through: a change named as the source of a rule is no history', () => {
    assert.deepEqual(rules('a.ts', '// (openspec add-personal-apps, « API des applications »)'), []);
  });
  it('ignores strings and code', () => {
    assert.deepEqual(rules('a.ts', "const id = 'APPS-001'; const jalon = 'jalon';"), []);
  });
  it('reads a stylesheet by its block comments', () => {
    assert.deepEqual(rules('a.css', '/* mockup semicirculardisk */ .a { content: "ARCH-001" }'), ['mockup-repo']);
  });
});
