// @vitest-environment happy-dom
// The reader's buttons (spec « Commandes du lecteur »): each one runs its action through the object that carries it,
// so a reader whose actions are a class's methods — the 3D engine — hears ◀ ▶ − + like the 2D reader's plain functions.
import { afterEach, expect, test, vi } from 'vitest';
import type { EngineEvent } from '../engine/types.js';
import { word } from '../i18n.js';
import { mountControls } from './controls.js';
import { openReader } from './test-support.js';

const fake = vi.hoisted(() => {
  /** The engine's shape for the page's wiring: its moves are methods that read `this`, as `BookEngine`'s do. */
  class FakeEngine {
    readonly reading = { position: 0 };
    readonly asked: string[] = [];
    private readonly listeners = new Set<(e: EngineEvent) => void>();
    constructor() {
      fake.engines.push(this);
    }
    on(l: (e: EngineEvent) => void) {
      this.listeners.add(l);
      return () => this.listeners.delete(l);
    }
    private send(key: string) {
      this.asked.push(key);
    }
    next() {
      this.send('next');
    }
    prev() {
      this.send('prev');
    }
    zoomIn() {
      this.send('zoomIn');
    }
    zoomOut() {
      this.send('zoomOut');
    }
    goTo() {}
    pause() {}
    resume() {}
    dispose() {}
  }
  return { FakeEngine, engines: [] as FakeEngine[] };
});

vi.mock('../support.js', () => ({ webgl2Available: () => true }));
vi.mock('../engine/engine.js', () => ({ BookEngine: fake.FakeEngine }));

/** A reader whose actions are methods reading `this`. */
class MethodReader {
  readonly asked: string[] = [];
  private ask(what: string) {
    this.asked.push(what);
  }
  prev() {
    this.ask('prev');
  }
  next() {
    this.ask('next');
  }
  zoomIn() {
    this.ask('zoomIn');
  }
  zoomOut() {
    this.ask('zoomOut');
  }
}

/** Clicks the buttons named, in the book's language (French), in this order. */
function click(root: ParentNode, ...words: Array<'previous' | 'next' | 'zoomIn' | 'zoomOut'>) {
  for (const w of words) {
    const b = root.querySelector<HTMLButtonElement>(`button[aria-label="${word('fr', w)}"]`);
    expect(b, word('fr', w)).not.toBeNull();
    b!.click();
  }
}

afterEach(() => document.body.replaceChildren());

test('◀ ▶ − + run the actions of a reader made of methods, through it', () => {
  const root = document.createElement('div');
  document.body.append(root);
  const reader = new MethodReader();
  const errors: unknown[] = [];
  const onError = (e: ErrorEvent) => errors.push(e.error);
  window.addEventListener('error', onError);
  const controls = mountControls(root, 'fr', reader, { nav: true, indicator: true });
  click(root, 'next', 'next', 'previous', 'zoomIn', 'zoomOut');
  window.removeEventListener('error', onError);
  expect(errors).toEqual([]);
  expect(reader.asked).toEqual(['next', 'next', 'prev', 'zoomIn', 'zoomOut']);
  controls.dispose();
});

test('full screen asks for the reader alone, then leaves it', () => {
  const root = document.createElement('div');
  document.body.append(root);
  const enter = vi.fn(() => Promise.resolve());
  root.requestFullscreen = enter;
  const controls = mountControls(root, 'fr', new MethodReader(), { nav: false, indicator: false });
  expect(root.querySelector(`button[aria-label="${word('fr', 'previous')}"]`)).toBeNull();
  root.querySelector<HTMLButtonElement>(`button[aria-label="${word('fr', 'fullScreen')}"]`)!.click();
  expect(enter).toHaveBeenCalledOnce();
  controls.dispose();
});

test('the page wires the engine itself to the buttons: its methods keep their engine', async () => {
  const host = await openReader(6, '');
  const engine = fake.engines[0]!;
  click(host, 'next', 'previous', 'zoomIn', 'zoomOut');
  expect(engine.asked).toEqual(['next', 'prev', 'zoomIn', 'zoomOut']);
});
