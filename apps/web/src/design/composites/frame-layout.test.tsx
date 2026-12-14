// @vitest-environment happy-dom
// frameLayout: the width tiers and the low height; useFrameLayout: the layout of an element's real size, followed as it
// changes, unless the owner gives it.
import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { frameLayout, useFrameLayout, type FrameLayout } from './frame-layout';

test('the tiers: 360 narrow, 600 normal, 899 normal, 900 wide; low under 460 high', () => {
  expect(frameLayout(360, 420)).toEqual({ width: 'narrow', low: true });
  expect(frameLayout(599, 460)).toEqual({ width: 'narrow', low: false });
  expect(frameLayout(600, 800).width).toBe('normal');
  expect(frameLayout(899, 800).width).toBe('normal');
  expect(frameLayout(900, 800).width).toBe('wide');
});

let tell: (() => void) | undefined;
afterEach(() => vi.unstubAllGlobals());

function Probe({ forced, seen }: { forced?: FrameLayout; seen: (l: FrameLayout) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  seen(useFrameLayout(ref, forced));
  return <div ref={ref} />;
}

test('the layout follows the element’s size; a forced layout measures nothing', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        tell = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  let last: FrameLayout | undefined;
  const { container, rerender } = render(<Probe seen={l => (last = l)} />);
  const el = container.firstElementChild as HTMLElement;
  const size = (w: number, h: number) => {
    Object.defineProperty(el, 'clientWidth', { value: w, configurable: true });
    Object.defineProperty(el, 'clientHeight', { value: h, configurable: true });
    act(() => tell?.());
  };
  size(360, 420);
  expect(last).toEqual({ width: 'narrow', low: true });
  size(1280, 800);
  expect(last).toEqual({ width: 'wide', low: false });
  tell = undefined;
  rerender(<Probe seen={l => (last = l)} forced={{ width: 'normal', low: false }} />);
  expect(last).toEqual({ width: 'normal', low: false });
  expect(tell).toBeUndefined();
});
