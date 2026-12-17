// The print check (spec F-097, TS-IMP-01…04): each rule, its exact limits (10 / 9.9 mm in Impression, 5 / 4.9 mm in
// Écran; 300 / 299 / 199 dpi), turned, scaled and cropped images, a cover's hinge, thin strokes, small texts.
import { makeComp, makeText, setPin, type Layer } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { px } from '../units.js';
import { printAlertCounts, printCheck, type PrintAlert } from './check.js';
import { PX_PER_PT } from './measure.js';
import { ASSET, bookIn, image, pageAt, rect, rich, withAsset, withLayers } from './test-support.js';

const screen = bookIn('screen');
const print = bookIn('print');
const rules = (alerts: PrintAlert[]) => alerts.map(a => `${a.rule}:${a.level}`);

describe('a page with nothing at risk', () => {
  it('has no alert', () => {
    expect(printCheck(pageAt(1), screen)).toEqual([]);
    expect(printCheck(pageAt(0), screen)).toEqual([]);
  });
});

describe('(a) the safety zone', () => {
  const p = pageAt(1);
  it('a text 10 mm from the cut in Impression is safe; at 9.9 mm it is cut', () => {
    expect(printCheck(withLayers(p, rich(p, 30, 3 + 10, 100, 30)), print)).toEqual([]);
    const [a] = printCheck(withLayers(p, rich(p, 30, 3 + 9.9, 100, 30)), print);
    expect(a).toMatchObject({ rule: 'safe', level: 'danger', fix: 'into-safe' });
    expect(a.message).toBe(
      'Le texte « Titre » entre dans la zone de sécurité : il pourrait être coupé à l’impression.',
    );
  });

  it('5 mm in Écran is safe, 4.9 mm is not (here on the fore-edge, the outer side)', () => {
    expect(printCheck(withLayers(p, rich(p, 3 + 216 - 5 - 80, 40, 80, 30)), screen)).toEqual([]);
    expect(rules(printCheck(withLayers(p, rich(p, 3 + 216 - 4.9 - 80, 40, 80, 30)), screen))).toEqual(['safe:danger']);
  });

  it('measures the binding side with its own margin (8 mm in Écran)', () => {
    expect(printCheck(withLayers(p, rich(p, 3 + 8, 40, 80, 30)), screen)).toEqual([]);
    expect(rules(printCheck(withLayers(p, rich(p, 3 + 7.9, 40, 80, 30)), screen))).toEqual(['safe:danger']);
  });

  it('a plain text is important by default, an image only when the page marks it', () => {
    const text = makeText(
      p.draw,
      { text: 'Coucou', font: 'inter', size: 60, weight: 400, italic: false, align: 'left' },
      {
        x: px(5),
        y: px(100),
      },
    );
    expect(rules(printCheck(withLayers(p, text), screen))).toEqual(['safe:danger']);
    const photo = image(p, 3000, 10, 100);
    const page = withAsset(withLayers(p, photo), 3000);
    expect(printCheck(page, screen).filter(a => a.rule === 'safe')).toEqual([]);
    const marked = { ...page, important: [page.draw.layers[0].id] };
    expect(printCheck(marked, screen).filter(a => a.rule === 'safe')).toHaveLength(1);
  });

  it('a hidden layer is never checked', () => {
    const l = rich(p, 0, 0, 50, 50);
    expect(printCheck(withLayers(p, { ...l, hidden: true }), screen)).toEqual([]);
  });
});

describe('(b) the bleed', () => {
  const p = pageAt(1);
  it('a band touching the bottom cut without reaching the drawing’s edge: a white line', () => {
    const [a] = printCheck(withLayers(p, rect(p, 20, 180, 150, 3 + 216 - 180)), screen);
    expect(a).toMatchObject({ rule: 'bleed', level: 'warn', fix: 'extend-bleed' });
    expect(a.message).toContain('touche le bord sans aller jusqu’au bout du fond perdu');
  });
  it('a band reaching the bleed’s end, or stopping before the cut, is fine', () => {
    expect(printCheck(withLayers(p, rect(p, 20, 180, 150, 222 - 180)), screen)).toEqual([]);
    expect(printCheck(withLayers(p, rect(p, 20, 180, 150, 30)), screen)).toEqual([]);
  });
  it('the binding side has no bleed: a band against it is fine', () => {
    expect(printCheck(withLayers(p, rect(p, 3, 50, 20, 20)), screen)).toEqual([]);
    const left = pageAt(2);
    expect(rules(printCheck(withLayers(left, rect(left, 3, 50, 20, 20)), screen))).toEqual(['bleed:warn']);
  });
});

describe('(c) the resolution', () => {
  const p = pageAt(1);
  // an image of 2550 px laid at 2550 local px is 216 mm wide at scale 1: 300 dpi exactly
  const at = (dpi: number, t = {}, assetW = 2550) => {
    const l = image(p, 2550, 111, 111, { scaleX: 300 / dpi, scaleY: 300 / dpi, ...t });
    return printCheck(withAsset(withLayers(p, l), assetW), screen).filter(a => a.rule === 'resolution');
  };
  it('300 dpi: nothing; 299: orange; 199: red', () => {
    expect(at(300)).toEqual([]);
    expect(at(299)).toMatchObject([{ level: 'warn', fix: 'shrink-image' }]);
    expect(at(199)).toMatchObject([{ level: 'danger' }]);
    expect(at(199)[0].message).toBe(
      'L’image « Photo » n’a que 199 dpi à cette taille : elle sera très floue à l’impression (300 dpi conseillés).',
    );
  });
  it('a turn changes nothing; a crop shows a part at the same scale', () => {
    expect(at(299, { rotation: 30 })).toHaveLength(1);
    expect(at(300, { rotation: 30 })).toEqual([]);
    const cropped = (scale: number) => {
      const l = image(p, 2550, 111, 111, { scaleX: scale, scaleY: scale });
      const page = withAsset(withLayers(p, { ...l, crop: { x: 0, y: 0, w: 1275, h: 2550 } }), 2550);
      return printCheck(page, screen).filter(a => a.rule === 'resolution');
    };
    expect(cropped(1)).toEqual([]);
    expect(cropped(1.5)).toMatchObject([{ level: 'warn' }]);
    expect(cropped(1.6)).toMatchObject([{ level: 'danger' }]);
  });
  it('an image stored smaller than its layer counts its own pixels', () => {
    expect(at(300, {}, 1275)).toMatchObject([{ level: 'danger' }]);
    expect(at(300, {}, 1275)[0].message).toContain('150 dpi');
  });
  it('an 800 px image over a whole 21.6 cm page is red (94 dpi)', () => {
    const l = image(p, 800, 111, 111, { scaleX: 2551 / 800, scaleY: 2551 / 800 });
    const [a] = printCheck(withAsset(withLayers(p, l), 800), screen).filter(x => x.rule === 'resolution');
    expect(a.level).toBe('danger');
    expect(a.message).toContain('94 dpi');
  });
  it('a composition’s scale counts for the images in it', () => {
    const l = image(p, 2550, 111, 111);
    const comp = {
      ...makeComp(p.draw, { layers: [l], timeline: { frames: [{ id: 'f', ms: 100 }] }, playback: 'loop' }),
    };
    const scaled = { ...comp, t: { ...comp.t, x: px(111), y: px(111), scaleX: 2, scaleY: 2 } };
    const page = withAsset(withLayers(p, scaled), 2550);
    expect(printCheck(page, screen).find(a => a.rule === 'resolution')).toMatchObject({
      level: 'danger',
      layerIds: [scaled.id],
    });
  });
  it('an image without its picture’s record is not measured', () => {
    expect(printCheck(withLayers(p, image(p, 100, 111, 111)), screen).filter(a => a.rule === 'resolution')).toEqual([]);
    expect(ASSET).toHaveLength(64);
  });
});

describe('(d) a cover’s hinge', () => {
  const front = pageAt(0);
  const back = pageAt(5);
  it('an element in the hinge is flagged on the front (left) and on the back (right)', () => {
    // the front cover's board starts at the drawing's left edge; its hinge is its first 8 mm
    expect(rules(printCheck(withLayers(front, rect(front, 4, 100, 20, 20)), screen))).toContain('hinge:warn');
    const backBoardRight = 15 + 216 + 3.5;
    const inHinge = withLayers(back, rect(back, backBoardRight - 10, 100, 6, 20));
    expect(printCheck(inHinge, screen).find(a => a.rule === 'hinge')).toMatchObject({ fix: 'into-safe' });
  });
  it('an element past the hinge, the background and a layer covering the board are fine', () => {
    expect(printCheck(withLayers(front, rect(front, 8, 100, 20, 20)), screen).filter(a => a.rule === 'hinge')).toEqual(
      [],
    );
    const bg = rect(front, 0, 0, 300, 300);
    const pinned = withLayers(front, bg);
    const draw = setPin(pinned.draw, bg.id, 'bottom');
    expect(printCheck({ ...pinned, draw }, screen)).toEqual([]);
    expect(printCheck(pinned, screen)).toEqual([]);
  });
  it('an interior page has no hinge', () => {
    const p = pageAt(1);
    expect(printCheck(withLayers(p, rect(p, 4, 100, 20, 20)), screen).filter(a => a.rule === 'hinge')).toEqual([]);
  });
});

describe('(e) thin strokes', () => {
  const p = pageAt(1);
  const strokes = (width: number, scale = 1) =>
    printCheck(withLayers(p, rect(p, 50, 50, 20, 20, width, { scaleX: scale, scaleY: scale })), screen).filter(
      a => a.rule === 'stroke',
    );
  it('under 0.25 pt (1.04 px at 300 dpi): an alert saying its width', () => {
    expect(strokes(1)).toMatchObject([{ level: 'warn', fix: null }]);
    expect(strokes(1)[0].message).toBe(
      'La forme « Bande » a un trait de 0,24 pt : sous 0,25 pt, il risque de ne pas s’imprimer.',
    );
    expect(strokes(1.05)).toEqual([]);
  });
  it('counts the layer’s scale', () => {
    expect(strokes(2, 0.5)).toHaveLength(1);
    expect(strokes(2, 1)).toEqual([]);
  });
});

describe('(f) a text too small for a young reader', () => {
  const p = pageAt(1);
  const small = (scale: number, size: number | null = null) => {
    const l = rich(p, 30, 30, 100, 30, size);
    const page = withLayers(p, { ...l, fit: { on: true, scale } });
    return printCheck(page, screen).filter(a => a.rule === 'text-size');
  };
  it('the book’s size (18 pt) fitted at 50 % is 9 pt: under 10 pt', () => {
    expect(small(0.5)).toMatchObject([{ level: 'warn', fix: null }]);
    expect(small(0.5)[0].message).toBe(
      'Texte trop petit pour un jeune lecteur : « Titre » descend à 9 pt (10 pt au moins).',
    );
    expect(small(0.6)).toEqual([]);
  });
  it('a run’s own size counts', () => {
    expect(small(1, 8)).toHaveLength(1);
    expect(small(1, 10)).toEqual([]);
  });
  it('a text box too, at the size its fitting draws it; a point text never', () => {
    const style = { font: 'inter', size: 12 * PX_PER_PT, weight: 400, italic: false, align: 'left' } as const;
    const at = { x: px(50), y: px(50) };
    const boxed = (text: string) => makeText(p.draw, { ...style, text }, at, { w: px(40), h: px(8), valign: 'top' });
    const sizes = (l: Layer) => printCheck(withLayers(p, l), screen).filter(a => a.rule === 'text-size');
    expect(sizes(boxed('Il était une fois'))).toEqual([]);
    expect(sizes(boxed('Il était une fois une petite fille. '.repeat(8)))).toMatchObject([{ level: 'warn' }]);
    expect(sizes(makeText(p.draw, { ...style, size: 8 * PX_PER_PT, text: 'Petit' }, at))).toEqual([]);
  });
});

describe('the counts and the order', () => {
  it('counts each gravity; the dangers come first', () => {
    const p = pageAt(1);
    const page = withLayers(p, rect(p, 20, 180, 150, 3 + 216 - 180), rich(p, 0, 50, 50, 20));
    const alerts = printCheck(page, screen);
    expect(rules(alerts)).toEqual(['safe:danger', 'bleed:warn']);
    expect(printAlertCounts(alerts)).toEqual({ warn: 1, danger: 1 });
    expect(printAlertCounts([])).toEqual({ warn: 0, danger: 0 });
  });
  it('a locked layer has no fix', () => {
    const p = pageAt(1);
    const l = rich(p, 0, 50, 50, 20);
    expect(printCheck(withLayers(p, { ...l, locked: true }), screen)).toMatchObject([{ rule: 'safe', fix: null }]);
  });
});
