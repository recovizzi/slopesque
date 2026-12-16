import { expect, test } from 'vitest';
import { frNumber, snapSentence, snapToStep } from './number-step';

const EVEN = { min: 4, max: 40, step: 2 };

test('an odd number goes to the next even one, halves up', () => {
  expect(snapToStep(13, EVEN)).toEqual({ value: 14, reason: 'step' });
  expect(snapToStep(12, EVEN)).toEqual({ value: 12, reason: 'none' });
});

test('the bounds win: under the minimum, over the maximum', () => {
  expect(snapToStep(1, EVEN)).toEqual({ value: 4, reason: 'min' });
  expect(snapToStep(99, EVEN)).toEqual({ value: 40, reason: 'max' });
});

test('a maximum off the grid is lowered to the last number of the grid', () => {
  expect(snapToStep(40, { min: 4, max: 39, step: 2 })).toEqual({ value: 38, reason: 'max' });
  expect(snapToStep(39, { min: 4, max: 39, step: 2 })).toEqual({ value: 38, reason: 'step' });
});

test('no maximum: any number above the minimum is rounded to the grid', () => {
  expect(snapToStep(1001, { min: 0, step: 5 })).toEqual({ value: 1000, reason: 'step' });
});

test('a decimal step: the grid at its decimals, written in French', () => {
  const LEADING = { min: 0.8, max: 3, step: 0.05 };
  expect(snapToStep(1.15, LEADING)).toEqual({ value: 1.15, reason: 'none' });
  expect(snapToStep(1.1 + 0.05, LEADING)).toEqual({ value: 1.15, reason: 'none' }); // 1.1500000000000001
  expect(snapToStep(1.17, LEADING)).toEqual({ value: 1.15, reason: 'step' });
  expect(snapToStep(3, LEADING)).toEqual({ value: 3, reason: 'none' });
  expect(snapSentence('step', 1.15, LEADING)).toBe('Arrondi au multiple de 0,05.');
  expect(snapSentence('min', 0.8, LEADING)).toBe('Ramené au minimum : 0,8.');
  expect(frNumber(1200.5)).toBe('1200,5');
});

test('the sentences', () => {
  expect(snapSentence('step', 14, EVEN)).toBe('Arrondi au nombre pair.');
  expect(snapSentence('step', 15, { min: 0, step: 5 })).toBe('Arrondi au multiple de 5.');
  expect(snapSentence('min', 4, EVEN)).toBe('Ramené au minimum : 4.');
  expect(snapSentence('max', 40, EVEN)).toBe('Ramené au maximum : 40.');
  expect(snapSentence('none', 12, EVEN)).toBe('');
});
