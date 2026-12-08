// A trump's shapes: its number, its default colours, its corner box.
import { expect, test } from 'vitest';
import { CORNER_BOX, trumpColors, trumpLabel } from './trumps';

test('the trumps: their label, two colours, the corner box', () => {
  expect([trumpLabel(0), trumpLabel(21)]).toEqual(['★', '21']);
  expect(trumpColors(0)).toEqual(['hsl(210 70% 80%)', 'hsl(250 55% 52%)']);
  expect(CORNER_BOX).toBe('M3.5 3.5H23.5A4 4 0 0 0 19.5 7.5V15.5A5 5 0 0 1 14.5 20.5H7.5A4 4 0 0 0 3.5 24.5Z');
});
