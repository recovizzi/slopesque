// @vitest-environment happy-dom
// The lab's side panel and page, without the real engine: the engine's numbers every half second, and the background
// and quality chosen kept when another choice builds a new book.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BookEngine } from '@slopesque/book-reader';
import { labBinding } from './bindings';
import type { LabChoice } from './LabSide';

const built: { quality?: string; book: { background: unknown } }[] = [];
const backgrounds: unknown[] = [];
const qualities: string[] = [];

vi.mock('@slopesque/book-reader', async original => {
  const r = await original<typeof import('@slopesque/book-reader')>();
  class FakeEngine {
    drawn = 0;
    stage = { renderer: {} };
    constructor(o: { quality?: string; book: { background: unknown } }) {
      built.push(o);
    }
    setBackground(b: unknown) {
      backgrounds.push(b);
    }
    setQuality(q: string) {
      qualities.push(q);
    }
    dispose() {}
  }
  return { ...r, BookEngine: FakeEngine };
});
vi.mock('@slopesque/book-reader/demo', async original => {
  const d = await original<typeof import('@slopesque/book-reader/demo')>();
  return { ...d, demoBook: (o: { background: unknown }) => ({ title: 'Démo', background: o.background }) };
});
vi.mock('@slopesque/book-reader/lab', () => ({
  DEMO_FIXTURES: { square: { title: 'Démo', author: '', seed: 1 } },
  engineNumbers: () => ({ textureMb: 1, calls: 2, quality: 'high' }),
  DebugLayer: class {
    dispose() {}
  },
  labPasses: () => ({ dispose() {} }),
  FIDELITY_MAX_MEAN: 1,
  gutterEquivalence: () => ({ maxError: 2e-4, points: 770, shapes: 24, worst: null }),
}));
vi.mock('./pane', () => ({ mountPane: () => ({ dispose() {}, current: () => ({}), reset() {} }) }));

const { bookLab } = await import('./BookLab');
const { LabSide } = await import('./LabSide');

const choice: LabChoice = {
  shape: 'square',
  binding: labBinding('hardcover', null),
  pages: 12,
  background: 'starry',
  quality: 'high',
  side: 2048,
};
const props = (engine: () => BookEngine | null): ComponentProps<typeof LabSide> => ({
  choice,
  shapes: ['square'],
  engine,
  debug: () => null,
  passes: () => null,
  pane: () => null,
  onChoice: () => {},
  onLook: () => {},
  onBook: () => {},
  onScenario: () => {},
  children: null,
});

beforeEach(() => {
  built.length = backgrounds.length = qualities.length = 0;
});
afterEach(() => vi.useRealTimers());

describe('the engine’s numbers', () => {
  test('images per second stay right on the next ticks, whatever the parent renders in between', () => {
    vi.useFakeTimers();
    // the engine mocked above: only `drawn` is read
    const engine: BookEngine = Reflect.construct(BookEngine, [{ book: {} }]);
    const get = () => engine;
    const view = render(<LabSide {...props(get)} />);
    const tick = () => {
      engine.drawn += 30;
      act(() => void vi.advanceTimersByTime(500));
      view.rerender(<LabSide {...props(() => engine)} />);
    };
    tick();
    expect(screen.getByText(/^60 img\/s/)).toBeTruthy();
    tick();
    expect(screen.getByText(/^60 img\/s/)).toBeTruthy();
    tick();
    expect(screen.getByText(/^60 img\/s/)).toBeTruthy();
  });
});

describe('the checks', () => {
  test('the gutter’s GLSL checked against its TypeScript, its largest gap said', async () => {
    const engine: BookEngine = Reflect.construct(BookEngine, [{ book: {} }]);
    render(<LabSide {...props(() => engine)} />);
    await userEvent.click(screen.getByRole('button', { name: 'Vérifier la gouttière' }));
    expect(screen.getByText(/^Gouttière GLSL ↔ TS : écart max 2\.00e-4 cm \(24 formes × 770 points\)/)).toBeTruthy();
  });
});

describe('the look chosen', () => {
  test('a background and a quality survive another choice of book', async () => {
    render(bookLab(new URLSearchParams('?test=1')));
    await userEvent.selectOptions(screen.getByLabelText('Fond'), 'snow');
    await userEvent.selectOptions(screen.getByLabelText('Qualité'), 'low');
    expect(backgrounds).toHaveLength(1);
    expect(qualities).toEqual(['low']);
    await userEvent.selectOptions(screen.getByLabelText('Pages'), '24');
    const last = built.at(-1);
    expect(last?.quality).toBe('low');
    expect(last?.book.background).not.toBe(built[0]?.book.background);
    expect(screen.getByLabelText<HTMLSelectElement>('Fond').value).toBe('snow');
    expect(screen.getByLabelText<HTMLSelectElement>('Qualité').value).toBe('low');
  });
});
