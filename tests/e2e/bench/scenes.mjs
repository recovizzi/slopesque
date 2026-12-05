// Documents built with the model for the drawing lab (apps/web ?draw-lab): the benchmark's (add-draw-motion
// design.md § 13: 800 × 800, 150 frames of 100 ms, three evolving layers — a shape, a text « Compteur », a vector
// that bends — and a live composition three levels deep, each level an evolving layer and an ink layer) and the
// screenshots' (a night sky with a star in a composition, nested compositions).
import { emptyDocument, makeComp, makeInk, makeShape, makeText, makeVector, newId, poseOf } from '@slopesque/draw';

const timeline = (n, ms = 100) => ({ frames: Array.from({ length: n }, () => ({ id: newId(), ms })) });

/** A two-step evolution of `layer` from frame `a` to frame `b`: its end's pose patched (`t` merged). */
function evolve(layer, a, b, end, mode = 'auto') {
  const start = poseOf(layer, mode);
  const fin = { ...start, ...end, t: { ...start.t, ...end.t } };
  const step = (frame, pose) => ({ frame, pose, ease: 'smooth', spin: 'cw', turns: 0 });
  return { ...layer, motion: { keys: [step(a, start), step(b, fin)] } };
}

const named = (layer, name, patch = {}) => ({ ...layer, name, ...patch });

/** An ink layer of a few wavy strokes around (x, y). */
function ink(doc, x, y, colour, name = 'Encre') {
  const strokes = Array.from({ length: 4 }, (_, i) => ({
    id: newId(),
    pts: Array.from({ length: 24 }, (_, k) => [k * 8 - 92, Math.sin(k / 3 + i) * 18 + i * 22 - 33]).flat(),
    size: 9,
    colour,
    smoothing: 0.5,
    thinning: 0.4,
  }));
  return named({ ...makeInk(doc, { x, y }), strokes }, name);
}

/** A closed path of `n` corners on a circle of radius `r` (one corner pushed out by `bend`). */
function polygon(n, r, fill, bend = 0) {
  const nodes = Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const k = i === 0 ? r + bend : r;
    return { p: { x: k * Math.cos(a), y: k * Math.sin(a) }, in: null, out: null, kind: 'corner' };
  });
  return { id: newId(), subpaths: [{ nodes, closed: true }], fill, stroke: null, rule: 'nonzero' };
}

/** The benchmark's document. */
export function benchDocument({ side = 800, frames = 150, depth = 3 } = {}) {
  const doc = { ...emptyDocument({ format: 'square', background: '#f4ecdcff', animated: false }) };
  doc.canvas = { ...doc.canvas, width: side, height: side };
  doc.timeline = timeline(frames);
  const f = doc.timeline.frames;
  const [first, last] = [f[0].id, f[f.length - 1].id];
  const shape = named(makeShape(doc, { shape: 'star', w: 160, h: 160, strokeWidth: 4 }, { x: 160, y: 160 }), 'Étoile', {
    fill: '#ffc83dff',
  });
  const text = named(
    makeText(
      doc,
      { text: 'Score : 0', font: 'inter', size: 56, weight: 700, italic: false, align: 'left' },
      { x: 220, y: 700 },
    ),
    'Score',
  );
  const vector = named(makeVector(doc, [polygon(6, 90, '#3d7dffff')], { x: 620, y: 220 }), 'Forme');
  const layers = [
    evolve(shape, first, last, { t: { x: 640, y: 620, rotation: 0, scaleX: 1.6, scaleY: 1.6 } }),
    evolve(text, first, last, { text: 'Score : 1000' }, 'count'),
    evolve(vector, first, last, { items: [polygon(6, 90, '#ff3d7dff', 120)] }),
  ];
  // the composition, `depth` levels: each its own timeline, an evolving layer and an ink layer, the next one inside
  let inner = null;
  for (let level = depth; level >= 1; level--) {
    const t = timeline(12 + level * 4);
    const g = t.frames;
    const ball = named(
      makeShape(doc, { shape: 'ellipse', w: 90, h: 90, strokeWidth: 0 }, { x: 300, y: 400 }),
      `Balle ${level}`,
      {
        fill: ['#e5484dff', '#30a46cff', '#8e4ec6ff'][level % 3],
      },
    );
    const content = [
      ink(doc, 400, 260 + level * 40, '#1d1d1fff', `Encre ${level}`),
      evolve(ball, g[0].id, g[g.length - 1].id, { t: { x: 500, y: 400 - level * 30 } }),
    ];
    if (inner) content.push(inner);
    inner = { ...makeComp(doc, { layers: content, timeline: t, playback: 'loop' }, `Niveau ${level}`) };
  }
  return { ...doc, layers: [...layers, inner] };
}

/** The screenshots' night sky (800 × 450): a sky, a hill, a title, and a star in a composition of `inner` frames
 *  (the project's `frames` by default) that turns (`nested`: the star's composition holding another, a mouth, holding a third). */
export function skyDocument({ frames = 12, inner = frames, nested = false } = {}) {
  const doc = { ...emptyDocument({ format: 'wide', background: '#1f2a4dff', animated: false }) };
  doc.canvas = { ...doc.canvas, width: 800, height: 450 };
  doc.timeline = timeline(frames, 80);
  const sky = named(makeShape(doc, { shape: 'rect', w: 800, h: 450, strokeWidth: 0 }, { x: 400, y: 225 }), 'Ciel', {
    fill: '#2b3a6bff',
  });
  const hill = named(
    makeShape(doc, { shape: 'ellipse', w: 900, h: 140, strokeWidth: 0 }, { x: 400, y: 440 }),
    'Colline',
    {
      fill: '#1d3b33ff',
    },
  );
  const title = named(
    makeText(
      doc,
      { text: 'Bonne nuit !', font: 'pacifico', size: 56, weight: 400, italic: false, align: 'left' },
      { x: 230, y: 110 },
    ),
    'Titre',
    { fill: '#ffffffff' },
  );
  const t = timeline(inner, 80);
  const g = t.frames;
  const star = named(makeShape(doc, { shape: 'star', w: 130, h: 130, strokeWidth: 0 }, { x: 600, y: 150 }), 'Étoile', {
    fill: '#ffd447ff',
  });
  const content = [evolve(star, g[0].id, g[g.length - 1].id, { t: { rotation: 0, scaleX: 1.2, scaleY: 1.2 } })];
  if (nested) {
    const mouth = named(
      makeShape(doc, { shape: 'ellipse', w: 60, h: 34, strokeWidth: 0 }, { x: 600, y: 300 }),
      'Bouche',
      {
        fill: '#5a0f1fff',
      },
    );
    const head = makeComp(doc, { layers: [mouth], timeline: timeline(4, 100), playback: 'loop' }, 'Bouche');
    content.push(
      makeComp(
        doc,
        {
          layers: [
            named(makeShape(doc, { shape: 'ellipse', w: 160, h: 160, strokeWidth: 0 }, { x: 600, y: 290 }), 'Visage', {
              fill: '#f1dccbff',
            }),
            head,
          ],
          timeline: timeline(8, 100),
          playback: 'loop',
        },
        'Tête',
      ),
    );
  }
  const comp = makeComp(doc, { layers: content, timeline: t, playback: 'loop' }, nested ? 'Personnage' : 'Étoile');
  return { ...doc, layers: [sky, hill, title, comp] };
}
