// @vitest-environment happy-dom
// StageActions and StageWord: a centred column under the stage's area, its word big.
import { describe, expect, test } from 'vitest';
import { StageActions, StageWord } from '..';
import { outline } from '../../testing/outline';

describe('StageActions and StageWord', () => {
  test('a centred column under the area, its word big; the Stack props pass', () => {
    expect(
      outline(
        <StageActions as="form" className="mine">
          <StageWord data-winner="">Chaud</StageWord>
        </StageActions>,
      ),
    ).toEqual({
      tag: 'form',
      classes: ['mine', 'stack', 'stage-controls'],
      attrs: { style: 'align-items:center;--stack-gap:var(--space-4)' },
      children: [{ tag: 'div', classes: ['stage-word'], attrs: { 'data-winner': '' }, children: ['Chaud'] }],
    });
  });
});
