// @vitest-environment happy-dom
// Dot: its colour and size; no outer margin, its user sets the gap (a Chip's dot apart from the name).
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Chip, Dot } from '..';
import { outline } from '../../testing/outline';

test('Dot: its colour and size', () => {
  expect(outline(<Dot color="red" />)).toEqual({ tag: 'span', classes: ['dot'], attrs: { style: '--c:red' } });
  expect(outline(<Dot color="red" size="md" className="x" />)).toEqual({
    tag: 'span',
    classes: ['dot', 'md', 'x'],
    attrs: { style: '--c:red' },
  });
});

test('Dot: no outer margin; a Chip sets its dot apart from the name', () => {
  const sheet = document.createElement('style');
  sheet.textContent = ['primitives/dot.css', 'primitives/chip.css']
    .map(f => readFileSync(`src/design/${f}`, 'utf8'))
    .join('\n');
  document.head.append(sheet);
  document.documentElement.style.setProperty('--space-2', '4px');
  const { container } = render(
    <>
      <Dot color="red" data-alone="" />
      <Chip color="red">Léa</Chip>
    </>,
  );
  const margins = (e: Element) => {
    const s = getComputedStyle(e);
    return [s.marginTop, s.marginRight, s.marginBottom, s.marginLeft].filter(m => m && m !== '0px');
  };
  expect(margins(container.querySelector('[data-alone]')!)).toEqual([]);
  expect(getComputedStyle(container.querySelector('.chip > .dot')!).marginRight).toBe('4px');
  document.documentElement.style.removeProperty('--space-2');
  sheet.remove();
});
