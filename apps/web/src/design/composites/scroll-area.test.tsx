// @vitest-environment happy-dom
// ScrollArea (openspec: add-poll-app, update-scroll-area): the thumb drawn from the area's own measures (its length and
// start as parts of the area; none while everything fits), the area's ref and attributes on the scrolling element, the
// bar hidden from the reader; the thumb dragged (the scroll follows the pointer), a page on the track, grown near the
// pointer and while dragged; measured again when an animation inside it ends.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ScrollArea, revealIn } from '..';
import { dragScroll, pageToward, revealDelta, thumbOf } from './ScrollArea';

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

describe('dragScroll', () => {
  const rail = { size: 1000, view: 250, track: 250 };
  test('the travel along the track, as much of the content (track 250 px for 1000 px: × 4)', () => {
    expect(dragScroll(100, 25, rail)).toBe(200);
    expect(dragScroll(400, -50, rail)).toBe(200);
    expect(dragScroll(0, 10, { size: 600, view: 300, track: 200 })).toBe(30);
  });
  test('held between the start and the end (size − view)', () => {
    expect(dragScroll(100, -100, rail)).toBe(0);
    expect(dragScroll(700, 100, rail)).toBe(750);
  });
  test('no track measured: the scroll stays', () => {
    expect(dragScroll(120, 40, { ...rail, track: 0 })).toBe(120);
  });
});

describe('pageToward', () => {
  const thumb = { len: 0.25, at: 0.5 }; // 100 → 150 px of a 200 px track
  test('before the thumb: a page back; after it: a page on; on it: nothing', () => {
    expect(pageToward(20, thumb, 200)).toBe(-1);
    expect(pageToward(180, thumb, 200)).toBe(1);
    expect(pageToward(120, thumb, 200)).toBe(0);
  });
});

/** A vertical area that overflows: 1000 px of content seen through 250 px (its track 250 px too). */
function overflowing() {
  const spies = [
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1000),
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(250),
  ];
  const r = render(<ScrollArea aria-label="Zone">overflows</ScrollArea>);
  const root = r.container.firstElementChild as HTMLElement;
  const q = (s: string) => root.querySelector<HTMLElement>(s)!;
  return { root, view: screen.getByLabelText('Zone'), track: q('.scroll-track'), thumb: q('.scroll-thumb'), spies };
}

describe('ScrollArea: the pointer', () => {
  test('the thumb dragged: the scroll follows the pointer, the area held (data-grip) until it is let go', () => {
    const { root, view, thumb, spies } = overflowing();
    try {
      fireEvent.pointerDown(thumb, { button: 0, pointerId: 1, clientX: 5, clientY: 10 });
      expect(root.dataset.grip).toBe('drag');
      fireEvent.pointerMove(thumb, { pointerId: 1, clientX: 400, clientY: 35 }); // 25 px down, outside the area
      expect(view.scrollTop).toBe(100);
      fireEvent.pointerMove(thumb, { pointerId: 2, clientY: 200 }); // another pointer: ignored
      expect(view.scrollTop).toBe(100);
      fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 400, clientY: 35 });
      expect(root.dataset.grip).toBeUndefined();
      fireEvent.pointerMove(thumb, { pointerId: 1, clientY: 200 }); // let go: nothing follows
      expect(view.scrollTop).toBe(100);
    } finally {
      spies.forEach(s => s.mockRestore());
    }
  });

  test('near the edge (the track hovered) the thumb grows; it stays grown while dragged', () => {
    const { root, track, thumb, spies } = overflowing();
    try {
      fireEvent.pointerEnter(track);
      expect(root.dataset.grip).toBe('near');
      fireEvent.pointerDown(thumb, { button: 0, pointerId: 1, clientY: 10 });
      fireEvent.pointerLeave(track);
      expect(root.dataset.grip).toBe('drag');
      fireEvent.pointerUp(thumb, { pointerId: 1, clientX: 900, clientY: 900 });
      expect(root.dataset.grip).toBeUndefined();
    } finally {
      spies.forEach(s => s.mockRestore());
    }
  });

  test('a press on the track outside the thumb: a page towards it; the right button: nothing', () => {
    const { view, track, spies } = overflowing();
    const by = vi.fn();
    view.scrollBy = by as typeof view.scrollBy;
    const rect = vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 12, 250));
    try {
      fireEvent.pointerDown(track, { button: 0, clientY: 200 }); // the thumb is 0 → 62.5 px
      expect(by).toHaveBeenLastCalledWith({ top: 250 * 0.9 });
      fireEvent.pointerDown(track, { button: 2, clientY: 200 });
      expect(by).toHaveBeenCalledTimes(1);
    } finally {
      rect.mockRestore();
      spies.forEach(s => s.mockRestore());
    }
  });

  test('the wheel over the track scrolls the view', () => {
    const { view, track, spies } = overflowing();
    const by = vi.fn();
    view.scrollBy = by as typeof view.scrollBy;
    try {
      fireEvent.wheel(track, { deltaY: 3, deltaMode: 1 });
      expect(by).toHaveBeenCalledWith({ top: 48 });
    } finally {
      spies.forEach(s => s.mockRestore());
    }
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

  test('the scrolling element as a list (`as`): its lines are its children', () => {
    const { container } = render(
      <ScrollArea as="ul" viewClassName="lines">
        <li>un</li>
      </ScrollArea>,
    );
    expect(container.querySelector('ul.scroll-area-view.lines > li')?.textContent).toBe('un');
  });

  test('no thumb while the content fits; one hidden from the reader (aria-hidden) when it overflows', () => {
    const { container, unmount } = render(<ScrollArea>fits</ScrollArea>);
    expect(container.querySelector('.scroll-thumb')).toBeNull();
    unmount();
    const height = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(400);
    const view = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
    try {
      const r = render(<ScrollArea>overflows</ScrollArea>);
      const thumb = r.container.querySelector<HTMLElement>('.scroll-track > .scroll-thumb');
      expect(thumb?.parentElement?.getAttribute('aria-hidden')).toBe('true');
      expect(thumb?.style.getPropertyValue('--len')).toBe('0.25');
    } finally {
      height.mockRestore();
      view.mockRestore();
    }
  });

  test('measured again when an animation running inside it ends (a child sliding to its place stretched it)', async () => {
    let width = 85,
      end = () => {};
    const finished = new Promise<void>(r => (end = r));
    const own = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'getAnimations');
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [{ finished }] });
    const spies = [
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => width),
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(40),
    ];
    try {
      const r = render(<ScrollArea orientation="horizontal">slides</ScrollArea>);
      const len = () => r.container.querySelector<HTMLElement>('.scroll-thumb')?.style.getPropertyValue('--len');
      expect(len()).toBe(String(40 / 85));
      width = 41; // the slide over: everything fits, and no observer is told
      await act(async () => end());
      expect(len()).toBeUndefined();
    } finally {
      spies.forEach(s => s.mockRestore());
      if (own) Object.defineProperty(HTMLElement.prototype, 'getAnimations', own);
      else Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations');
    }
  });
});

describe('revealIn', () => {
  test('the scroll along an axis: centred, or just into view (nothing when it is)', () => {
    expect(revealDelta(300, 40, 0, 200, 'center')).toBe(220);
    expect(revealDelta(50, 40, 0, 200, 'nearest')).toBe(0);
    expect(revealDelta(190, 40, 0, 200, 'nearest')).toBe(30);
    expect(revealDelta(-30, 40, 0, 200, 'nearest')).toBe(-30);
    expect(revealDelta(10, 400, 0, 200, 'nearest')).toBe(10); // larger than the view: its start at the view's
  });

  test('scrolls the view alone: its scrolling ancestor stays where it is', () => {
    const r = render(
      <div className="outer">
        <ScrollArea orientation="horizontal">
          <span className="el">page</span>
        </ScrollArea>
      </div>,
    );
    const outer = r.container.querySelector<HTMLElement>('.outer')!;
    const view = r.container.querySelector<HTMLElement>('.scroll-area-view')!;
    const el = r.container.querySelector<HTMLElement>('.el')!;
    const box = (left: number, width: number) => () => ({ left, width, top: 0, height: 20 }) as DOMRect;
    vi.spyOn(view, 'getBoundingClientRect').mockImplementation(box(100, 200));
    vi.spyOn(el, 'getBoundingClientRect').mockImplementation(box(500, 40));
    vi.spyOn(view, 'clientWidth', 'get').mockReturnValue(200);
    vi.spyOn(view, 'clientHeight', 'get').mockReturnValue(20);
    revealIn(view, el, { inline: 'center' });
    expect(view.scrollLeft).toBe(320);
    expect(view.scrollTop).toBe(0);
    expect(outer.scrollLeft).toBe(0);
  });
});
