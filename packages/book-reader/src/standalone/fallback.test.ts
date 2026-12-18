// @vitest-environment happy-dom
// A lost WebGL context that does not come back (the engine's `fallback`): the 2D reader takes over at the same
// position; the engine's address and visibility listeners go with it.
import { expect, test, vi } from 'vitest';
import type { EngineEvent } from '../engine/types.js';
import { word } from '../i18n.js';
import { flatPictures, openReader } from './test-support.js';

const fake = vi.hoisted(() => {
  class FakeEngine {
    readonly reading = { position: 3 };
    readonly goTo = vi.fn();
    readonly pause = vi.fn();
    readonly resume = vi.fn();
    readonly dispose = vi.fn();
    private readonly listeners = new Set<(e: EngineEvent) => void>();
    constructor() {
      fake.engines.push(this);
    }
    on(l: (e: EngineEvent) => void) {
      this.listeners.add(l);
      return () => this.listeners.delete(l);
    }
    emit(e: EngineEvent) {
      for (const l of this.listeners) l(e);
    }
    next() {}
    prev() {}
    zoomIn() {}
    zoomOut() {}
  }
  return { FakeEngine, engines: [] as FakeEngine[] };
});

vi.mock('../support.js', () => ({ webgl2Available: () => true }));
vi.mock('../engine/engine.js', () => ({ BookEngine: fake.FakeEngine }));

test('the 2D reader takes over at the same place; the engine no longer hears the page', async () => {
  const host = await openReader(6, '#page-3');
  const engine = fake.engines[0]!;
  expect(host.querySelector('canvas')).not.toBeNull();
  engine.emit({ type: 'fallback' });
  expect(engine.dispose).toHaveBeenCalledOnce();
  expect(host.querySelector('canvas')).toBeNull();
  expect(host.querySelector('.mph-message')?.textContent).toBe(word('fr', 'contextLost'));
  await vi.waitFor(() => expect(flatPictures(host).filter(s => s.startsWith('blob:'))).toHaveLength(2));
  expect(location.hash).toBe('#page-4');

  document.dispatchEvent(new Event('visibilitychange'));
  history.replaceState(null, '', '#page-8');
  dispatchEvent(new HashChangeEvent('hashchange'));
  expect(engine.pause).not.toHaveBeenCalled();
  expect(engine.resume).not.toHaveBeenCalled();
  expect(engine.goTo).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(location.hash).toBe('#page-8'));
});
