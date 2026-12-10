// @vitest-environment happy-dom
// StageLayout: the stage's head, its area (with its attributes), the actions only when given.
import { describe, expect, test } from 'vitest';
import { StageLayout } from '..';
import { outline } from '../../testing/outline';

describe('StageLayout', () => {
  test('the layout: head, area (its attributes), actions only when given (the Toasts stand above them)', () => {
    expect(outline(<StageLayout head={<i />} areaProps={{ className: 'x', 'data-a': '1' } as object} />)).toEqual({
      tag: 'div',
      classes: ['stage-layout'],
      children: [{ tag: 'i' }, { tag: 'div', classes: ['stage-area', 'x'], attrs: { 'data-a': '1' } }],
    });
    expect(
      outline(
        <StageLayout head={null} actions="go" data-s="">
          area
        </StageLayout>,
      ),
    ).toEqual({
      tag: 'div',
      classes: ['stage-layout'],
      attrs: { 'data-s': '' },
      children: [
        { tag: 'div', classes: ['stage-area'], children: ['area'] },
        { tag: 'div', classes: ['stage-actions'], attrs: { 'data-toast-floor': '' }, children: ['go'] },
      ],
    });
  });
});
