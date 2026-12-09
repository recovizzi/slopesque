// @vitest-environment happy-dom
// An evolving layer INSIDE a composition, on the renderer's path (add-draw-motion design.md § 4, § 5.4, § 13): the
// project's recipe holds the composition with its own recipe at the frame it shows (a loop of 5 frames in a project
// of 10), each evolving layer there at its state; the steps' objects are what build.ts makes of them — the shape
// placed where the evolution has it, the « Machine à écrire » text built from what the model reveals on that frame
// (`drawnOfShown`, fabric/drawn.ts; mocked here: a text's object needs a real canvas and font).
import { Rect } from 'fabric';
import {
  compView,
  emptyDocument,
  levelRecipe,
  FULL_PROFILE,
  makeComp,
  makeShape,
  makeText,
  newId,
  poseOf,
  type DrawDocument,
  type Drawn,
  type FrameRecipe,
  type Id,
  type Layer,
  type Pose,
  type TextMode,
  type Timeline,
} from '@slopesque/draw';
import { describe, expect, test, vi } from 'vitest';
import type { CompPictures } from './build';
import { FrameSources } from '../anim/sources';
import { CellCache } from './frames';
import { ImageCache } from './images';
import { recipeContext, stepObjects } from './steps';

const revealed = vi.hoisted(() => ({ calls: [] as { text: string; graphemes: number | null }[] }));
vi.mock('./drawn', () => ({
  buildDrawnText: (shown: { text: string }, drawn: readonly Drawn[]) => {
    revealed.calls.push({ text: shown.text, graphemes: drawn[0].reveal?.graphemes ?? null });
    return { obj: new Rect({ width: 10, height: 10 }), centre: { x: 0, y: 0 } };
  },
}));

const timeline = (n: number): Timeline => ({ frames: Array.from({ length: n }, () => ({ id: newId(), ms: 100 })) });

/** `layer` evolving from frame `a` to frame `b`, its end's pose patched. */
function evolve<L extends Layer>(layer: L, a: Id, b: Id, end: Partial<Pose>, mode: TextMode = 'auto'): L {
  const start = poseOf(layer, mode);
  const fin = { ...start, ...end, t: { ...start.t, ...end.t } } as Pose;
  const key = (frame: Id, pose: typeof start) => ({
    frame,
    pose,
    ease: 'linear' as const,
    spin: 'cw' as const,
    turns: 0,
  });
  return { ...layer, motion: { keys: [key(a, start), key(b, fin)] } };
}

/** A project of 10 frames holding a looping composition of 5: a square going from x 100 to 500, and « Bonjour » typed
 *  from « Bon ». */
function scene() {
  const doc: DrawDocument = {
    ...emptyDocument(
      { format: 'free', size: { width: 800, height: 600 }, background: null, animated: false },
      FULL_PROFILE,
    ),
    timeline: timeline(10),
  };
  const t = timeline(5);
  const [first, last] = [t.frames[0].id, t.frames[4].id];
  const square = makeShape(doc, { shape: 'rect', w: 40, h: 40, strokeWidth: 0 }, { x: 100, y: 300 });
  const style = { font: 'inter', size: 40, weight: 400, italic: false, align: 'left' } as const;
  const text = makeText(doc, { text: 'Bon', ...style }, { x: 300, y: 100 });
  const comp = makeComp(doc, {
    layers: [
      evolve(square, first, last, { t: { ...square.t, x: 500 } }),
      evolve(text, first, last, { text: 'Bonjour' } as Partial<Pose>, 'type'),
    ],
    timeline: t,
    playback: 'loop',
  });
  return { doc: { ...doc, layers: [comp] }, comp };
}

const ctxBase = (comps?: CompPictures) => ({ blobs: new Map(), images: new ImageCache(), comps });
const cells = () => new CellCache(new FrameSources()); // no animated layer here: never asked

describe('an evolving layer inside a composition', () => {
  test('the project’s frames play the composition’s, its evolving square at its state on each', () => {
    const { doc } = scene();
    const inner = (i: number) => {
      const step = levelRecipe(doc, i).steps[0];
      if (step.kind !== 'comp') throw new Error('not a composition');
      return step.inner;
    };
    expect([0, 1, 4, 5, 9].map(i => inner(i).index)).toEqual([0, 1, 4, 0, 4]); // a loop of 5
    const xs = [0, 1, 2, 3, 4].map(i => inner(i).steps[0].layer.t.x);
    expect(xs).toEqual([100, 200, 300, 400, 500]);
  });

  test('its recipe’s objects: the square placed where it is, the text built from what is revealed', () => {
    const { doc, comp } = scene();
    const given: FrameRecipe[] = [];
    const comps: CompPictures = {
      build: (_, __, inner) => {
        if (inner) given.push(inner);
        return { obj: new Rect({ width: 10, height: 10 }), centre: { x: 0, y: 0 } };
      },
      variant: () => [],
      close: () => {},
    };
    const project = levelRecipe(doc, 7);
    stepObjects(project.steps, recipeContext(ctxBase(comps), doc, project, cells()));
    const step = project.steps[0];
    expect(step.kind === 'comp' && given[0]).toBe(step.kind === 'comp' && step.inner); // the composition at frame 2

    revealed.calls.length = 0;
    const view = compView(doc, comp);
    const inner = given[0];
    const made = stepObjects(inner.steps, recipeContext(ctxBase(), view, inner, cells()));
    expect(made.objs[0].left).toBe(300);
    expect(revealed.calls).toHaveLength(1);
    const typing = revealed.calls[0];
    expect(typing.text).toBe('Bonjour'); // the whole text laid out…
    expect(typing.graphemes).toBeGreaterThan(3); // …« Bon » and some of what follows shown
    expect(typing.graphemes).toBeLessThan(7);
  });
});
