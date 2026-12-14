// @vitest-environment happy-dom
// Listening to a sound of the book: through the panel's one output (a fake context: happy-dom has no Web Audio), at
// its volume, once; paused and resumed in a 300 ms fade from where it was; stopped; its end said.
import { afterEach, describe, expect, test, vi } from 'vitest';

class Param {
  value = 1;
  events: string[] = [];
  cancelScheduledValues = () => undefined;
  setValueAtTime = (v: number, t: number) => {
    this.value = v;
    this.events.push(`set ${v}@${t}`);
  };
  linearRampToValueAtTime = (v: number, t: number) => {
    this.value = v;
    this.events.push(`ramp ${v}@${t}`);
  };
}
class Node {
  connected: unknown[] = [];
  connect = (n: unknown) => void this.connected.push(n);
  disconnect = () => void (this.connected = []);
}
const made: Source[] = [];
class Source extends Node {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  started: [number, number] | null = null;
  stoppedAt: number | null = null;
  start = (t: number, offset: number) => void (this.started = [t, offset]);
  stop = (t = 0) => void (this.stoppedAt = t);
}
class FakeContext {
  currentTime = 0;
  destination = new Node();
  resume = vi.fn(() => Promise.resolve());
  createGain = () => Object.assign(new Node(), { gain: new Param() });
  createBufferSource = () => {
    const s = new Source();
    made.push(s);
    return s;
  };
  decodeAudioData = (b: ArrayBuffer) =>
    b.byteLength ? Promise.resolve({ duration: 2 }) : Promise.reject(new DOMException('bad', 'EncodingError'));
}

async function load() {
  vi.resetModules();
  made.length = 0;
  vi.stubGlobal('AudioContext', FakeContext);
  const output = await import('../../../lib/sound-output');
  const { listenTo } = await import('./listen');
  return { output, listenTo };
}

afterEach(() => vi.unstubAllGlobals());

describe('listening to a sound', () => {
  test('plays it once through the panel’s output, at its volume', async () => {
    const { output, listenTo } = await load();
    const l = await listenTo(new ArrayBuffer(8), 0.7);
    const [s] = made;
    expect(s?.started).toEqual([0, 0]);
    expect(l?.snapshot()).toEqual({ started: true, paused: false, audible: true });
    const gain = s?.connected[0];
    expect(gain && typeof gain === 'object' && 'connected' in gain && gain.connected).toEqual([output.soundOutput()]);
    const ends = vi.fn();
    l?.onChange(ends);
    s?.onended?.();
    await l?.done;
    expect(l?.snapshot()).toMatchObject({ paused: true, audible: false });
    expect(ends).toHaveBeenCalled();
  });

  test('paused in a fade, resumed from where it was', async () => {
    const { listenTo } = await load();
    const ctx = made;
    const l = await listenTo(new ArrayBuffer(8), 1);
    const context = (await import('../../../lib/sound-output')).audioContext();
    if (!(context instanceof FakeContext)) throw new Error('fake context expected');
    context.currentTime = 1.2;
    l?.pause();
    expect(ctx[0]?.stoppedAt).toBeCloseTo(1.5);
    expect(l?.snapshot()).toMatchObject({ paused: true, audible: false });
    context.currentTime = 4;
    l?.play();
    expect(ctx[1]?.started?.[1]).toBeCloseTo(1.2);
    ctx[0]?.onended?.();
    expect(l?.snapshot().audible).toBe(true);
    l?.stop();
    expect(l?.snapshot()).toMatchObject({ paused: true, audible: false });
  });

  test('a sound that can’t be decoded: an error; no Web Audio: nothing', async () => {
    const { listenTo } = await load();
    await expect(listenTo(new ArrayBuffer(0), 1)).rejects.toThrow();
    vi.resetModules();
    vi.stubGlobal('AudioContext', undefined);
    const again = await import('./listen');
    expect(await again.listenTo(new ArrayBuffer(8), 1)).toBeNull();
  });
});
