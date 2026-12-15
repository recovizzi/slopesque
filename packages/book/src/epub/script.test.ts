// The sound button's script (F-185, T-255), run on a page made of plain objects: hidden until it runs, plays the
// page's sounds from their start on a touch only, stops them on the next touch, when an effect ends alone, and when
// the page is left.
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { EPUB_SCRIPT } from './files.js';

type Listener = () => void;
class Target {
  private on = new Map<string, Listener[]>();
  addEventListener(type: string, fn: Listener) {
    this.on.set(type, [...(this.on.get(type) ?? []), fn]);
  }
  fire(type: string) {
    for (const fn of this.on.get(type) ?? []) fn();
  }
}
class Element extends Target {
  constructor(private attrs: Record<string, string>) {
    super();
  }
  getAttribute(name: string) {
    return this.attrs[name] ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }
  removeAttribute(name: string) {
    delete this.attrs[name];
  }
  has(name: string) {
    return name in this.attrs;
  }
}
class Audio extends Element {
  paused = true;
  ended = false;
  currentTime = 7;
  volume = 1;
  plays = 0;
  play() {
    this.paused = false;
    this.plays++;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

function page(readyState = 'complete') {
  const button = new Element({ hidden: 'hidden', 'aria-label': 'Écouter', 'data-stop': 'Arrêter' });
  const forest = new Audio({ loop: 'loop', 'data-volume': '0.4' });
  const gull = new Audio({ 'data-volume': 'nope' });
  const document = Object.assign(new Target(), {
    readyState,
    hidden: false,
    querySelector: (s: string) => (s === '.mph-sound' ? button : null),
    querySelectorAll: (s: string) => (s === 'audio.mph-audio' ? [forest, gull] : []),
  });
  const window = new Target();
  runInNewContext(EPUB_SCRIPT, { document, window });
  return { button, forest, gull, document, window };
}

describe('the sound button’s script', () => {
  it('shows the button once it runs, and plays nothing before a touch', () => {
    const { button, forest, gull } = page();
    expect(button.has('hidden')).toBe(false);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect([forest.plays, gull.plays]).toEqual([0, 0]);
    expect(forest.volume).toBe(0.4);
    expect(gull.volume).toBe(1);
  });

  it('plays the sounds from their start on a touch, stops them on the next', () => {
    const { button, forest, gull } = page();
    button.fire('click');
    expect([forest.plays, gull.plays, forest.currentTime]).toEqual([1, 1, 0]);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Arrêter');
    forest.currentTime = 3;
    button.fire('click');
    expect([forest.paused, gull.paused, forest.currentTime]).toEqual([true, true, 0]);
    expect(button.getAttribute('aria-label')).toBe('Écouter');
  });

  it('turns back to ▶ when the last sound ends, and stops when the page is left', () => {
    const p = page();
    p.button.fire('click');
    p.gull.paused = true;
    p.gull.ended = true;
    p.gull.fire('ended');
    expect(p.button.getAttribute('aria-pressed')).toBe('true');
    p.window.fire('pagehide');
    expect(p.forest.paused).toBe(true);
    expect(p.button.getAttribute('aria-pressed')).toBe('false');
    p.button.fire('click');
    Object.assign(p.document, { hidden: true });
    p.document.fire('visibilitychange');
    expect(p.forest.paused).toBe(true);
  });

  it('waits for the page to load when it runs first', () => {
    const p = page('loading');
    expect(p.button.has('hidden')).toBe(true);
    p.document.fire('DOMContentLoaded');
    expect(p.button.has('hidden')).toBe(false);
  });
});
