// The engine's view control (view.ts `viewControl`): before the canvas is mounted, a zoom of 1 and nothing moves;
// once it is, every call goes to the view.
import { describe, expect, test, vi } from 'vitest';
import type { ViewControl } from '../engine/types';
import { viewControl } from './view';

function fakeView(): ViewControl {
  return {
    get: vi.fn(() => ({ zoom: 2, x: 0, y: 0 })),
    zoomTo: vi.fn(),
    zoomBy: vi.fn(),
    panBy: vi.fn(),
    fit: vi.fn(),
    actual: vi.fn(),
    setFrame: vi.fn(),
  };
}

describe('the engine’s view control', () => {
  test('before the mount: a zoom of 1, the rest does nothing', () => {
    const control = viewControl(() => null);
    expect(control.get()).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(() => {
      control.zoomTo(2);
      control.zoomBy(1.1);
      control.panBy(3, 4);
      control.fit();
      control.actual();
      control.setFrame({ x: 0, y: 0, w: 10, h: 10 });
    }).not.toThrow();
  });

  test('mounted: each call goes to the view', () => {
    let view: ViewControl | null = null;
    const control = viewControl(() => view);
    const v = fakeView();
    view = v;
    expect(control.get()).toEqual({ zoom: 2, x: 0, y: 0 });
    control.zoomTo(3, { x: 1, y: 2 });
    control.zoomBy(1.5);
    control.panBy(5, 6);
    control.fit();
    control.actual();
    control.setFrame({ x: 1, y: 1, w: 9, h: 9 });
    expect(v.zoomTo).toHaveBeenCalledWith(3, { x: 1, y: 2 });
    expect(v.zoomBy).toHaveBeenCalledWith(1.5, undefined);
    expect(v.panBy).toHaveBeenCalledWith(5, 6);
    expect(v.fit).toHaveBeenCalledOnce();
    expect(v.actual).toHaveBeenCalledOnce();
    expect(v.setFrame).toHaveBeenCalledWith({ x: 1, y: 1, w: 9, h: 9 });
  });
});
