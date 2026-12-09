// @vitest-environment happy-dom
// VisuallyHidden: a span for the screen readers.
import { expect, test } from 'vitest';
import { VisuallyHidden } from '..';
import { outline } from '../../testing/outline';

test('VisuallyHidden: a span for the screen readers, its attributes kept', () => {
  expect(outline(<VisuallyHidden aria-live="polite">Carte déplacée</VisuallyHidden>)).toEqual({
    tag: 'span',
    classes: ['visually-hidden'],
    attrs: { 'aria-live': 'polite' },
    children: ['Carte déplacée'],
  });
});
