// @vitest-environment happy-dom
// The editor's size (size.ts): narrow, low and short from its root's size — a 360 × 620 panel's page is narrow and low
// but not short (its title menu above the tools), a 360 × 420 one is short (beside them) —, the width of the top bar's
// right part, measured again on each resize and once more when the layout changes (its tool column moved).
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { layoutOf, useEditorSize, type EditorSize } from './size';

describe('layoutOf', () => {
  it('a page in a 360 × 620 panel: narrow and low, not short', () => {
    expect(layoutOf(360, 448)).toEqual({ narrow: true, low: true, short: false });
  });
  it('a page in a 360 × 420 panel: short', () => {
    expect(layoutOf(360, 250)).toEqual({ narrow: true, low: true, short: true });
  });
  it('a wide and high editor: none of them', () => {
    expect(layoutOf(780, 560)).toEqual({ narrow: false, low: false, short: false });
    expect(layoutOf(780, 448).narrow).toBe(false);
  });
});

describe('useEditorSize', () => {
  let changed: () => void = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        changed = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
  afterEach(cleanup);

  function Probe({ out }: { out: (s: EditorSize) => void }) {
    const root = useRef<HTMLDivElement>(null);
    out(useEditorSize(root));
    return (
      <div ref={root}>
        <div className="draw-top" />
      </div>
    );
  }

  it('measures the root and the top bar’s right part as they change', () => {
    let size: EditorSize | null = null;
    const view = render(<Probe out={s => (size = s)} />);
    const root = view.container.firstElementChild as HTMLElement;
    const sized = (w: number, h: number, top: number) => {
      Object.defineProperty(root, 'clientWidth', { value: w, configurable: true });
      Object.defineProperty(root, 'clientHeight', { value: h, configurable: true });
      root.querySelector('.draw-top')!.getBoundingClientRect = () => ({ width: top }) as DOMRect;
      act(() => changed());
    };
    sized(360, 448, 171.5);
    expect(size).toMatchObject({ narrow: true, low: true, short: false, top: 172 });
    sized(360, 250, 171.5);
    expect(size).toMatchObject({ short: true });
  });

  it('measures again once a new layout is drawn (the tools moved), not on every resize', () => {
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(f => frames.push(f));
    const caf = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});
    const run = () => act(() => frames.splice(0).forEach(f => f(0)));
    let size: EditorSize | null = null;
    const view = render(<Probe out={s => (size = s)} />);
    const root = view.container.firstElementChild as HTMLElement;
    const bar = root.querySelector('.draw-top')!;
    Object.defineProperty(root, 'clientWidth', { value: 360, configurable: true });
    Object.defineProperty(root, 'clientHeight', { value: 250, configurable: true });
    bar.getBoundingClientRect = () => ({ width: 100 }) as DOMRect;
    act(() => changed());
    expect(size).toMatchObject({ short: true, top: 100 });
    bar.getBoundingClientRect = () => ({ width: 120 }) as DOMRect;
    run();
    run();
    expect(size).toMatchObject({ short: true, top: 120 });
    act(() => changed());
    expect(frames).toHaveLength(0);
    raf.mockRestore();
    caf.mockRestore();
  });
});
