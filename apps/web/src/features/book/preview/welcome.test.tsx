// @vitest-environment happy-dom
// The home's welcome animation (F-001 to F-004): the engine's demo book arriving on its second spread, then the fade
// into the home, 2.5 s from the engine's start; a click, Escape or Enter ends it at once; the engine waited for 2 s at
// most (an engine come at 1.9 s plays the whole animation), later than that the home without it; « reduce motion »: a
// fade of 300 ms, the engine not loaded; once in the panel's life; the engine warmed while the home loads, only when
// the animation will play with it. The engine is a stand-in.
import type { EngineOptions } from '@slopesque/book-reader';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Welcome, WELCOME_WAIT_MS, welcomeDue } from './Welcome';

const made: EngineOptions[] = [];
let disposed = 0;
let release: (() => void) | null = null;
let loads = 0;

type Reader = typeof import('@slopesque/book-reader');
const actual = vi.hoisted(() => ({ reader: null as Reader | null }));

vi.mock('./reader', () => ({
  loadReader: async () => {
    loads++;
    await new Promise<void>(r => (release = r));
    return {
      ...actual.reader,
      webgl2Available: () => true,
      BookEngine: class {
        constructor(o: EngineOptions) {
          made.push(o);
        }
        dispose() {
          disposed++;
        }
      },
    };
  },
}));

const reduce = (on: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && /reduce/.test(q), addEventListener() {} }));

// the engine's modules loaded before the clock is faked (their first import takes real time)
beforeAll(async () => {
  actual.reader = await vi.importActual<Reader>('@slopesque/book-reader');
  await import('@slopesque/book-reader/demo');
});

beforeEach(() => {
  vi.useFakeTimers();
  made.length = 0;
  disposed = 0;
  loads = 0;
  release = null;
  reduce(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const leaving = () => screen.getByRole('presentation').hasAttribute('data-leaving');
const step = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('the welcome animation', () => {
  it('plays once in the panel’s life, and never when it is off', () => {
    expect(welcomeDue(true)).toBe(true);
    expect(welcomeDue(false)).toBe(false);
    render(<Welcome onDone={() => {}} />);
    expect(welcomeDue(true)).toBe(false);
  });

  it('shows the demo book arriving and turning a page, then fades into the home: 2.5 s from the engine’s start', async () => {
    const done = vi.fn();
    const view = render(<Welcome onDone={done} />);
    await step(100);
    release?.();
    await step(50);
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ keys: null, panel: true, start: 2, reducedMotion: false });
    expect(made[0]!.book.title).toBe('Ma Petite Histoire');
    expect(made[0]!.book.preset.intro.durationMs).toBe(600);
    expect(made[0]!.book.preset.curl.autoFlipMs).toBe(650);
    await step(2049); // 2.1 s from the engine's start (at 100 ms), then the fade
    expect(leaving()).toBe(false);
    await step(1);
    expect(leaving()).toBe(true);
    expect(done).not.toHaveBeenCalled();
    await step(400);
    expect(done).toHaveBeenCalledTimes(1);
    view.unmount();
    expect(disposed).toBe(1);
  });

  it('ends at once on a click, Escape or Enter', async () => {
    for (const end of [
      () => fireEvent.click(screen.getByRole('presentation')),
      () => fireEvent.keyDown(document, { key: 'Escape' }),
      () => fireEvent.keyDown(window, { key: 'Enter' }),
    ]) {
      const done = vi.fn();
      const view = render(<Welcome onDone={done} />);
      release?.();
      await step(50);
      act(end);
      expect(leaving()).toBe(true);
      await step(400);
      expect(done).toHaveBeenCalledTimes(1);
      view.unmount();
    }
  });

  it('Enter ends it without also pressing the button underneath', async () => {
    const pressed = vi.fn();
    const view = render(
      <>
        <button onClick={pressed}>sous l’animation</button>
        <Welcome onDone={() => {}} />
      </>,
    );
    release?.();
    await step(50);
    screen.getByRole('button', { name: 'sous l’animation' }).focus();
    const notPrevented = fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(notPrevented).toBe(false);
    expect(leaving()).toBe(true);
    view.unmount();
  });

  it('waits 2 s for the engine: one come at 1.9 s plays the whole animation, 2.5 s from its start', async () => {
    expect(WELCOME_WAIT_MS).toBe(2000);
    const done = vi.fn();
    render(<Welcome onDone={done} />);
    await step(1900);
    expect(leaving()).toBe(false);
    expect(screen.getByRole('presentation').hasAttribute('data-engine')).toBe(false);
    release?.();
    await step(1);
    expect(made).toHaveLength(1);
    expect(screen.getByRole('presentation').hasAttribute('data-engine')).toBe(true);
    await step(2098); // 2.1 s from the engine's start (at 1.9 s), then the fade
    expect(leaving()).toBe(false);
    await step(1);
    expect(leaving()).toBe(true);
    await step(400);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('lets the home show when the engine is later than 2 s, and makes none afterwards', async () => {
    const done = vi.fn();
    render(<Welcome onDone={done} />);
    await step(1999);
    expect(leaving()).toBe(false);
    await step(1);
    expect(leaving()).toBe(true);
    await step(400);
    expect(done).toHaveBeenCalledTimes(1);
    release?.();
    await step(50);
    expect(made).toHaveLength(0);
  });

  it('is a fade of 300 ms under « reduce motion », the engine not loaded', async () => {
    reduce(true);
    const done = vi.fn();
    render(<Welcome onDone={done} />);
    await step(0);
    expect(leaving()).toBe(true);
    expect(screen.getByRole('presentation').hasAttribute('data-reduced')).toBe(true);
    expect(screen.getByRole('presentation').style.getPropertyValue('--mph-preview-fade')).toBe('300ms');
    await step(299);
    expect(done).not.toHaveBeenCalled();
    await step(1);
    expect(done).toHaveBeenCalledTimes(1);
    expect(loads).toBe(0);
  });
});

describe('the engine warmed while the home loads', () => {
  it('only when the animation will play with it: on, not yet played, motion not reduced', async () => {
    vi.resetModules();
    const fresh = await import('./Welcome');
    reduce(true);
    fresh.warmWelcome(true);
    reduce(false);
    fresh.warmWelcome(false);
    expect(loads).toBe(0);
    fresh.warmWelcome(true);
    expect(loads).toBe(1);
    render(<fresh.Welcome onDone={() => {}} />);
    expect(loads).toBe(2);
    fresh.warmWelcome(true);
    expect(loads).toBe(2);
  });
});
