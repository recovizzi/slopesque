// @vitest-environment happy-dom
// The pieces of the Paquets de cartes (openspec add-decks-app): Felt (its two sizes), Tilt's markup (a div, a button,
// lifted), useTilt under a mouse (the lean toward the pointer, the light, back to flat; light only under « réduire les
// animations »; nothing without a real pointer, nor while off, nor for a finger), Marquee (the doubled row and its
// hidden copy, one row when off, a row to scroll oneself under « réduire les animations »).
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Felt, Marquee, Tilt } from '..';
import { useTilt } from './Tilt';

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
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
/** Every frame until the values settle. */
const settle = () => {
  for (let n = 0; frames.length && n < 500; n++) frames.shift()!(n * 16);
};

describe('Felt', () => {
  test('large by default, small; its attributes', () => {
    expect(html(<Felt className="table" data-x="1" />)).toBe('<div class="felt table" data-x="1"></div>');
    expect(html(<Felt size="sm">a</Felt>)).toBe('<div class="felt sm">a</div>');
  });
});

describe('Tilt', () => {
  test('a div holding what leans and its light; a button (type button), lifted', () => {
    expect(html(<Tilt className="c">x</Tilt>)).toBe(
      '<div class="tilt c"><span class="tilt-in">x<span class="tilt-glare"></span></span></div>',
    );
    expect(
      html(
        <Tilt as="button" lifted aria-label="Atout 21">
          x
        </Tilt>,
      ),
    ).toBe(
      '<button aria-label="Atout 21" type="button" class="tilt lifted"><span class="tilt-in">x' +
        '<span class="tilt-glare"></span></span></button>',
    );
  });

  function Card({ off, max }: { off?: boolean; max?: number }) {
    const ref = useTilt<HTMLDivElement>({ off, max });
    return <div ref={ref} data-testid="card" />;
  }
  const setup = (props: { off?: boolean; max?: number } = {}) => {
    const r = render(<Card {...props} />);
    const el = r.getByTestId('card');
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100 } as DOMRect);
    const at = (x: number, y: number, pointerType = 'mouse') => {
      act(() => {
        fireEvent.pointerEnter(el, { pointerType });
        fireEvent.pointerMove(el, { pointerType, clientX: x, clientY: y });
        settle();
      });
    };
    const v = (name: string) => el.style.getPropertyValue(`--${name}`);
    return { el, at, v, r };
  };

  test('the pointer in the top-right corner: that corner goes back, the light there; flat again when it leaves', () => {
    const { el, at, v } = setup();
    at(100, 0);
    expect([v('tilt-x'), v('tilt-y'), v('glare-x'), v('glare-y'), v('glare-o')]).toEqual([
      '12.00',
      '12.00',
      '100.0%',
      '0.0%',
      '1.000',
    ]);
    expect(el.dataset.tilting).toBe('');
    at(25, 75);
    expect([v('tilt-x'), v('tilt-y')]).toEqual(['-6.00', '-6.00']);
    act(() => {
      fireEvent.pointerLeave(el, { pointerType: 'mouse' });
      settle();
    });
    expect([v('tilt-x'), v('tilt-y'), v('glare-o')]).toEqual(['0.00', '0.00', '0.000']);
    expect(el.dataset.tilting).toBeUndefined();
  });

  test('`max`: the largest lean', () => {
    const { at, v } = setup({ max: 5 });
    at(0, 100);
    expect([v('tilt-x'), v('tilt-y')]).toEqual(['-5.00', '-5.00']);
  });

  test('under « réduire les animations »: no lean, the light still follows', () => {
    media.still = true;
    const { at, v } = setup();
    at(100, 0);
    expect([v('tilt-x'), v('tilt-y'), v('glare-x'), v('glare-o')]).toEqual(['0.00', '0.00', '100.0%', '1.000']);
  });

  test('nothing without a real pointer (a touch screen), nor for a finger, nor while off', () => {
    media.fine = false;
    const a = setup();
    a.at(100, 0);
    expect(a.v('tilt-x')).toBe('');
    a.r.unmount();
    media.fine = true;
    const b = setup();
    b.at(100, 0, 'touch');
    expect(b.v('tilt-x')).toBe('');
    b.r.unmount();
    const c = setup({ off: true });
    c.at(100, 0);
    expect(c.v('glare-o')).toBe('0.000');
    expect(c.el.dataset.tilting).toBeUndefined();
  });
});

describe('Marquee', () => {
  const items = (
    <>
      <i>1</i>
      <i>2</i>
    </>
  );
  test('on hover: the row doubled, the copy hidden from screen readers and inert; its turn as a custom property', () => {
    expect(html(<Marquee className="m">{items}</Marquee>)).toBe(
      '<span class="marquee is-loop m" style="--marquee-time:24s"><span class="marquee-track">' +
        '<span class="marquee-row"><i>1</i><i>2</i></span>' +
        '<span class="marquee-row" aria-hidden="true" inert=""><i>1</i><i>2</i></span></span></span>',
    );
    expect(html(<Marquee duration={8}>{items}</Marquee>)).toContain('style="--marquee-time:8s"');
  });
  test('off: one row, no copy', () => {
    expect(html(<Marquee run="off">{items}</Marquee>)).toBe(
      '<span class="marquee is-off"><span class="marquee-track"><span class="marquee-row"><i>1</i><i>2</i></span>' +
        '</span></span>',
    );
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
