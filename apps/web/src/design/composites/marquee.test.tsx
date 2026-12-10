// @vitest-environment happy-dom
// Marquee: a row that scrolls on hover.
import { render } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Marquee } from '..';
import { outline } from '../../testing/outline';

/** The media queries that match: a real pointer, « réduire les animations ». */
let media = { fine: true, still: false };

let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  media = { fine: true, still: false };
  frames = [];
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduced-motion') ? media.still : q.includes('pointer: fine') && media.fine,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Marquee', () => {
  const items = (
    <>
      <i>1</i>
      <i>2</i>
    </>
  );
  test('on hover: the row doubled, the copy hidden from screen readers and inert; its turn as a custom property', () => {
    expect(outline(<Marquee className="m">{items}</Marquee>)).toEqual({
      tag: 'span',
      classes: ['is-loop', 'm', 'marquee'],
      attrs: { style: '--marquee-time:24s' },
      children: [
        {
          tag: 'span',
          classes: ['marquee-track'],
          children: [
            {
              tag: 'span',
              classes: ['marquee-row'],
              children: [
                { tag: 'i', children: ['1'] },
                { tag: 'i', children: ['2'] },
              ],
            },
            {
              tag: 'span',
              classes: ['marquee-row'],
              attrs: { 'aria-hidden': 'true', inert: '' },
              children: [
                { tag: 'i', children: ['1'] },
                { tag: 'i', children: ['2'] },
              ],
            },
          ],
        },
      ],
    });
    expect(html(<Marquee duration={8}>{items}</Marquee>)).toContain('style="--marquee-time:8s"');
  });
  test('off: one row, no copy', () => {
    expect(outline(<Marquee run="off">{items}</Marquee>)).toEqual({
      tag: 'span',
      classes: ['is-off', 'marquee'],
      children: [
        {
          tag: 'span',
          classes: ['marquee-track'],
          children: [
            {
              tag: 'span',
              classes: ['marquee-row'],
              children: [
                { tag: 'i', children: ['1'] },
                { tag: 'i', children: ['2'] },
              ],
            },
          ],
        },
      ],
    });
  });
  test('under « réduire les animations »: one row in a horizontal ScrollArea, no copy', () => {
    media.still = true;
    const { container } = render(<Marquee>{items}</Marquee>);
    const root = container.firstElementChild!;
    expect(root.className).toBe('scroll-area horizontal marquee is-still');
    expect(root.querySelectorAll('.marquee-row')).toHaveLength(1);
    expect(root.querySelector('.marquee-row')!.className).toBe('scroll-area-view marquee-row');
    expect(root.querySelector('[aria-hidden="true"] i')).toBeNull();
    expect(root.textContent).toBe('12');
  });
});
