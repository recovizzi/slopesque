// @vitest-environment happy-dom
// ScrollArea (openspec: add-poll-app): the thumb drawn from the area's own measures (its length and start as parts of the
// area; none while everything fits), the area's ref and attributes on the scrolling element, the bar decorative.
import { cleanup, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ScrollArea } from '..';
import { thumbOf } from './ScrollArea';

afterEach(cleanup);

const sizes = (w: number, cw: number, h: number, ch: number, left = 0, top = 0) => ({
  scrollWidth: w,
  clientWidth: cw,
  scrollLeft: left,
  scrollHeight: h,
  clientHeight: ch,
  scrollTop: top,
});

describe('thumbOf', () => {
  test('a part of the area, as long as what is seen, starting where the scroll is', () => {
    expect(thumbOf('vertical', sizes(0, 0, 400, 100, 0, 100))).toEqual({ len: 0.25, at: 0.25 });
    expect(thumbOf('horizontal', sizes(300, 100, 0, 0, 150))).toEqual({ len: 1 / 3, at: 0.5 });
  });
  test('none while everything fits (a pixel of rounding is not an overflow)', () => {
    expect(thumbOf('vertical', sizes(0, 0, 100, 100))).toBeNull();
    expect(thumbOf('vertical', sizes(0, 0, 101, 100))).toBeNull();
    expect(thumbOf('horizontal', sizes(100, 100, 500, 50))).toBeNull();
  });
});

describe('ScrollArea', () => {
  test("the ref and the attributes are the scrolling element's; its class and the orientation the root's", () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <ScrollArea
        ref={ref}
        orientation="horizontal"
        className="mine"
        viewClassName="row"
        aria-label="Rangée"
        tabIndex={0}
      >
        <span>un</span>
      </ScrollArea>,
    );
    expect(container.firstElementChild?.className).toBe('scroll-area horizontal mine');
    const view = screen.getByLabelText('Rangée');
    expect(view).toBe(ref.current);
    expect(view.className).toBe('scroll-area-view row');
  });

  test('no thumb while the content fits; a decorative one (aria-hidden) when it overflows', () => {
    const { container, unmount } = render(<ScrollArea>fits</ScrollArea>);
    expect(container.querySelector('.scroll-thumb')).toBeNull();
    unmount();
    const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400);
    const view = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
    try {
      const r = render(<ScrollArea>overflows</ScrollArea>);
      const thumb = r.container.querySelector<HTMLElement>('.scroll-thumb');
      expect(thumb?.getAttribute('aria-hidden')).toBe('true');
      expect(thumb?.style.getPropertyValue('--len')).toBe('0.25');
    } finally {
      height.mockRestore();
      view.mockRestore();
    }
  });
});
