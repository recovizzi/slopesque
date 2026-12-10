// @vitest-environment happy-dom
// The banner on one row (oneRow.ts): a row's width on one row (its items, gaps, padding and borders, even wrapped);
// what it gives up first — its optional item (the step's name), then its words (compact) —, read from the row as it
// is, the name shown or not; « too wide » only for the content it was measured for. happy-dom lays nothing out: the
// widths are given, and a change of the place's size is told to its ResizeObserver, as a browser would.
import { act, cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { optionalWidth, rowFit, rowWidth, rowWidths, tooWide, useTooWide } from './oneRow';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function row(widths: number[]) {
  const r = document.body.appendChild(Object.assign(document.createElement('div'), {}));
  Object.assign(r.style, { display: 'flex', columnGap: '8px', padding: '0 6px', border: '1px solid' });
  for (const w of widths) {
    const item = r.appendChild(document.createElement('span'));
    item.getBoundingClientRect = () => DOMRect.fromRect({ width: w, height: 20 });
  }
  return r;
}

describe('the banner on one row', () => {
  test('a row is its items, its gaps, its padding and borders', () => {
    expect(rowWidth(row([100, 60, 40]))).toBe(200 + 2 * 8 + 12 + 2);
    expect(rowWidth(row([]))).toBe(14);
  });

  test('the optional item adds its width and its parent’s gap; none adds nothing', () => {
    const r = row([60]);
    r.style.columnGap = '4px';
    expect(optionalWidth(r.children[0] as HTMLElement)).toBe(64);
    expect(optionalWidth(null)).toBe(0);
  });

  test('both widths from the row as it is, its optional item shown or not', () => {
    expect(rowWidths(372, 64, true)).toEqual({ plain: 308, named: 372 });
    expect(rowWidths(308, 64, false)).toEqual({ plain: 308, named: 372 });
  });

  test('it gives up the name first, then its words', () => {
    expect(rowFit(400, 308, 372)).toBe('named');
    expect(rowFit(372, 308, 372)).toBe('named');
    expect(rowFit(340, 308, 372)).toBe('plain');
    expect(rowFit(300, 308, 372)).toBe('compact');
  });

  test('too wide once measured wider than its room without its name, for this content only', () => {
    const fit = { room: 400, need: 420, key: 'a' };
    expect(tooWide(fit, 'a')).toBe(true);
    expect(tooWide(fit, 'b')).toBe(false); // another content: shown full, measured again
    expect(tooWide({ ...fit, need: 400 }, 'a')).toBe(false);
    expect(tooWide({ ...fit, room: null }, 'a')).toBe(false);
  });
});

/** A ResizeObserver that a test fires, as a browser does when the place changes size. */
class FakeResizeObserver implements ResizeObserver {
  static all: FakeResizeObserver[] = [];
  constructor(private readonly cb: ResizeObserverCallback) {
    FakeResizeObserver.all.push(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  static fire() {
    for (const ro of FakeResizeObserver.all) ro.cb([], ro);
  }
}

/** A banner-like row: the steps (200 px of buttons, 60 px of name and a 4 px gap while shown), then 100 px more. */
function Row({ full = true }: { full?: boolean }) {
  const place = useRef<HTMLDivElement>(null);
  const r = useRef<HTMLDivElement>(null);
  const tight = useTooWide(place, r, 'k');
  return (
    <div ref={place} data-testid="place">
      <div ref={r} role="toolbar" data-full={full && !tight} data-key="k" data-tight={tight} style={{ columnGap: 8 }}>
        <span data-testid="steps" style={{ columnGap: 4 }}>
          <span data-optional data-testid="name" />
        </span>
        <span data-testid="rest" />
      </div>
    </div>
  );
}

describe('the hook', () => {
  let room = 0;
  beforeEach(() => {
    FakeResizeObserver.all = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const shown = screen.getByRole('toolbar').dataset.name === 'fits';
      const id = this.dataset.testid;
      const width =
        id === 'place' ? room : id === 'steps' ? 200 + (shown ? 64 : 0) : id === 'name' ? 60 : id === 'rest' ? 100 : 0;
      return DOMRect.fromRect({ width, height: 20 });
    });
  });

  const resize = async (to: number) => {
    room = to;
    await act(async () => FakeResizeObserver.fire());
  };
  const state = () => {
    const bar = screen.getByRole('toolbar');
    return [bar.dataset.name ?? null, bar.dataset.tight];
  };

  test('wide: the name shown; narrower: the name gone, the words kept; narrower still: compact; and back', async () => {
    render(<Row />);
    expect(state()).toEqual([null, 'false']); // the name hidden until measured to fit
    await resize(400);
    expect(state()).toEqual(['fits', 'false']);
    await resize(340);
    expect(state()).toEqual([null, 'false']);
    await resize(300);
    expect(state()).toEqual([null, 'true']);
    await resize(372);
    expect(state()).toEqual(['fits', 'false']);
  });

  test('a compact row never shows the name', async () => {
    render(<Row full={false} />);
    await resize(1000);
    expect(state()[0]).toBeNull();
  });
});
