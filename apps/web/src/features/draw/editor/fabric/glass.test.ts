// @vitest-environment happy-dom
// The glass and the grain on Fabric's objects, their drawing recorded (happy-dom has no 2D canvas; the pixels
// themselves were checked in Chromium: the backdrop blurred inside the shape only, the grain the same at each render).
import { setEffect, type DrawDocument, type Layer } from '@slopesque/draw';
import type { FabricObject } from 'fabric';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { withRects } from '../test/docs';
import { buildLayer } from './build';
import { effectCaching } from './effects';
import { copies } from './glass';
import { paintGrain } from './grain';
import { ImageCache } from './images';

const ctx = { blobs: new Map(), images: new ImageCache() };

/** A 2D context that records what is drawn and the state it is drawn with. */
class Recorder {
  readonly calls: { op: string; args: unknown[]; state: Record<string, unknown> }[] = [];
  filter = 'none';
  globalCompositeOperation = 'source-over';
  globalAlpha = 1;
  shadowBlur = 7;
  shadowOffsetX = 3;
  shadowOffsetY = 3;
  imageSmoothingEnabled = true;
  imageSmoothingQuality = 'low';
  fillStyle: unknown = null;
  private m = new DOMMatrix();
  private stack: DOMMatrix[] = [];
  constructor(readonly canvas: { width: number; height: number }) {}
  private record(op: string, args: unknown[]) {
    const { filter, globalCompositeOperation, globalAlpha, shadowBlur } = this;
    this.calls.push({ op, args, state: { filter, globalCompositeOperation, globalAlpha, shadowBlur } });
  }
  getTransform = () => DOMMatrix.fromMatrix(this.m);
  setTransform = (a: DOMMatrix | number, ...rest: number[]) => {
    this.m = typeof a === 'number' ? new DOMMatrix([a, ...rest]) : DOMMatrix.fromMatrix(a);
  };
  save = () => this.stack.push(this.m);
  restore = () => {
    this.m = this.stack.pop() ?? this.m;
    this.shadowBlur = 7;
    this.filter = 'none';
    this.globalCompositeOperation = 'source-over';
  };
  reset = () => {};
  scale = (x: number, y: number) => {
    this.m = this.m.scale(x, y);
  };
  clearRect = () => {};
  drawImage = (...args: unknown[]) => this.record('drawImage', args);
  fillRect = (...args: unknown[]) => this.record('fillRect', args);
  createPattern = () => ({ setTransform: (m: DOMMatrix) => this.record('pattern', [m]) });
  putImageData = () => {};
}

class FakeCanvas {
  readonly context: Recorder;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.context = new Recorder(this);
    made.push(this);
  }
  getContext = () => this.context;
}
let made: FakeCanvas[] = [];

/** The recorder stands for a 2D context: only what the code under test calls is there. */
function context(canvas: { width: number; height: number }, m: DOMMatrix) {
  const r = new Recorder(canvas);
  r.setTransform(m);
  const stands = (x: Recorder): x is Recorder & CanvasRenderingContext2D => x instanceof Recorder;
  if (!stands(r)) throw new Error('a recorder');
  return r;
}

afterEach(() => {
  vi.unstubAllGlobals();
  made = [];
});

function rect(effects: Layer['effects'], fill = '#ffffff66'): Layer {
  const d = withRects(1);
  const l = d.layers[0];
  if (l.kind !== 'shape') throw new Error('a shape');
  let doc: DrawDocument = { ...d, layers: [{ ...l, fill, stroke: null }] };
  for (const e of effects) doc = setEffect(doc, [l.id], e);
  return doc.layers[0];
}

/** The object as Fabric has it while drawing its cache: a 100 × 50 picture at zoom 1. */
function cached(obj: FabricObject): ThisParameterType<FabricObject['drawCacheOnCanvas']> {
  const picture = new FakeCanvas(102, 52);
  const stands = (x: FakeCanvas): x is FakeCanvas & HTMLCanvasElement => x instanceof FakeCanvas;
  const pictureContext = context(picture, new DOMMatrix());
  if (!stands(picture)) throw new Error('a fake canvas');
  return Object.assign(obj, {
    _cacheCanvas: picture,
    _cacheContext: pictureContext,
    zoomX: 1,
    zoomY: 1,
    cacheTranslationX: 51,
    cacheTranslationY: 26,
  });
}

describe('the glass', () => {
  test('copies of the picture make its faintest paint opaque (at most 16)', () => {
    expect(copies(1)).toEqual({ whole: 1, last: 0 });
    expect(copies(0.4)).toEqual({ whole: 2, last: expect.closeTo(0.5, 6) });
    expect(copies(0.25)).toEqual({ whole: 4, last: 0 });
    expect(copies(0.01)).toEqual({ whole: 16, last: 0 });
  });

  test('what is under is blurred, kept to the shape, drawn before the layer, without its shadow', () => {
    vi.stubGlobal('OffscreenCanvas', FakeCanvas);
    const layer = rect([{ kind: 'glass', blur: 12 }]);
    expect(effectCaching(layer)).toBe(true);
    const obj = cached(buildLayer(layer, ctx).obj);
    const screen = context({ width: 400, height: 300 }, new DOMMatrix().translate(100, 100));
    obj.drawCacheOnCanvas(screen);
    // the shape: the picture added to itself (a white at 40 %: twice and a half)
    const shape = made.find(c => c.context.calls.some(k => k.state.globalCompositeOperation === 'lighter'))!.context
      .calls;
    expect(shape.map(c => [c.state.globalCompositeOperation, c.state.globalAlpha])).toEqual([
      ['lighter', 1],
      ['lighter', 1],
      ['lighter', expect.closeTo(0.5, 2)],
    ]);
    // the backdrop: the screen's canvas under the picture, blurred (12 px on a smaller copy), then cut to the shape
    const low = made.find(c => c.context.calls.some(k => k.args[0] === screen.canvas))!.context.calls[0];
    expect(low.state.filter).toBe('blur(3px)');
    const frost = made.find(c => c.context.calls.some(k => k.state.globalCompositeOperation === 'destination-in'))!;
    // on the screen: the glass, then the layer's own picture
    expect(screen.calls.map(c => c.args[0])).toEqual([frost, obj._cacheCanvas]);
    expect(screen.calls[0].state.shadowBlur).toBe(0);
    expect(screen.calls[1].state.shadowBlur).toBe(7);
  });
});

describe('the grain', () => {
  test('laid inside the layer (source-atop) at its amount, its grains in the layer’s plane', () => {
    const screen = context({ width: 200, height: 100 }, new DOMMatrix().translate(100, 50).scale(2));
    vi.stubGlobal('OffscreenCanvas', FakeCanvas);
    paintGrain(screen, { kind: 'grain', amount: 0.3, size: 2 }, { x: 5, y: 7 });
    const [pattern, fill] = screen.calls;
    expect((pattern.args[0] as DOMMatrix).transformPoint({ x: 1, y: 1 })).toMatchObject({ x: -3, y: -5 });
    expect(fill.state).toMatchObject({ globalCompositeOperation: 'source-atop', globalAlpha: 0.3 });
    // the whole canvas, back in the object's plane
    expect(fill.args).toEqual([-50, -25, 100, 50]);
  });

  test('in a cache of its own, painted into it only', () => {
    const layer = rect([{ kind: 'grain', amount: 0.5, size: 2 }], '#3366ccff');
    expect(effectCaching(layer)).toBe(true);
    const obj = buildLayer(layer, ctx).obj;
    expect(obj.needsItsOwnCache()).toBe(true);
  });
});
