import { describe, expect, it } from 'vitest';
import { emptyDocument } from '../document.js';
import { contentBounds } from '../geometry/bounds.js';
import { makeFrames, makeShape, makeText, makeZone } from '../layers.js';
import { addInkStroke } from '../ops/ink.js';
import { setHidden } from '../ops/layers.js';
import { addMaskStroke } from '../ops/mask.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, plus, withImage, withRects } from '../test-support.js';
import type { DrawDocument, Layer } from '../types.js';
import { svgBlockers, toSvg } from './svg.js';

/** A small XML well-formedness check: balanced tags, quoted attributes, no stray « < » or « & ». */
function wellFormed(xml: string): boolean {
  const body = xml.replace(/^<\?xml[^?]*\?>\n/, '');
  const stack: string[] = [];
  const tag = /^<(\/?)([\w:-]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>$/;
  for (const part of body.split(/(<[^>]*>)/)) {
    if (!part) continue;
    if (part.startsWith('<')) {
      const m = tag.exec(part);
      if (!m) return false;
      if (m[1]) {
        if (stack.pop() !== m[2]) return false;
      } else if (!m[4]) stack.push(m[2]);
    } else if (/&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(part) || part.includes('>')) return false;
  }
  return stack.length === 0;
}

const withLayer = (d: DrawDocument, f: (l: Layer) => Layer, i = d.layers.length - 1): DrawDocument => ({
  ...d,
  layers: d.layers.map((l, k) => (k === i ? f(l) : l)),
});

function textDoc(text: string): DrawDocument {
  const d = blank();
  return plus(
    d,
    makeText(d, { text, font: 'caveat', size: 30, weight: 700, italic: true, align: 'right' }, { x: 200, y: 100 }),
  );
}

describe('the SVG of a document', () => {
  it('escapes a person’s text, keeps it a text, embeds its font', () => {
    const svg = toSvg(textDoc(`<script>alert('x')</script> & "Inès"\u0000\nligne 2 🌙`), {
      caveat: { family: 'Caveat "Hand"', files: [{ woff2: 'd09GMgABAAA=', weight: '400 700' }] },
    });
    expect(wellFormed(svg)).toBe(true);
    expect(svg).not.toContain('<script');
    expect(svg).toContain(`&lt;script&gt;alert('x')&lt;/script&gt; &amp; "Inès"</tspan>`);
    expect(svg).toContain('ligne 2 🌙</tspan>');
    expect(svg).not.toContain('\u0000');
    expect(svg).toContain(
      '@font-face{font-family:"Caveat \\"Hand\\"";font-weight:400 700;src:url(data:font/woff2;base64,d09GMgABAAA=)',
    );
    expect(svg).toContain('font-family="&quot;Caveat \\&quot;Hand\\&quot;&quot;, cursive"');
    expect(svg).toMatch(/font-weight="700" font-style="italic" text-anchor="end"/);
  });

  it('falls back on a generic family without the font, and refuses font data that is not base64', () => {
    const svg = toSvg(textDoc('a'), { caveat: { family: 'X', files: [{ woff2: 'a)b"}' }] } });
    expect(svg).not.toContain('@font-face');
    const odd = toSvg(textDoc('a'), { caveat: { family: 'X', files: [{ woff2: 'AAAA', weight: '400;}' }] } });
    expect(odd).toContain('@font-face{font-family:"X";src:url(data:font/woff2;base64,AAAA)');
    expect(toSvg(textDoc('a'), {})).toContain('font-family="cursive"');
  });

  it('writes shapes and vectors as paths, ink as outlines, on the background, hidden layers left out', () => {
    let d = withRects(2);
    const r = addInkStroke(
      d,
      { pts: [10, 10, 50, 40], size: 6, colour: '#00ff0080', smoothing: 0.5, thinning: 0.5 },
      { layer: null, fresh: false },
      FULL_PROFILE,
    );
    if (!r.ok) throw new Error('refused');
    d = setHidden(r.doc, d.layers[1].id, true);
    const svg = toSvg(d, {});
    expect(wellFormed(svg)).toBe(true);
    expect(svg.match(/<path /g)).toHaveLength(2);
    expect(svg).toContain('fill="#00ff00" fill-opacity="0.502"');
    expect(svg).toContain('stroke="#3a2a10" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"');
    expect(svg).toMatch(/<rect x="\d+" y="\d+" width="\d+" height="\d+" fill="#ffffff"\/>/);
    expect(svg).toMatch(/<g transform="matrix\(1 0 0 1 [\d.]+ [\d.]+\)">/);
  });

  it('crops « Libre » to its content; a fixed format keeps its canvas; transparent has no background', () => {
    const d = withRects(1);
    const c = contentBounds(d);
    expect(toSvg(d, {})).toContain(`viewBox="${c?.x} ${c?.y} ${c?.w} ${c?.h}"`);
    const sq = emptyDocument({ format: 'square', background: null, animated: false });
    const svg = toSvg(plus(sq, makeShape(sq, { shape: 'star', w: 9, h: 9, strokeWidth: 0 }, { x: 5, y: 5 })), {});
    expect(svg).toContain('width="1024" height="1024" viewBox="0 0 1024 1024"');
    expect(svg).not.toContain('<rect');
  });

  it('writes the heart, the triangle and the bubble as filled paths', () => {
    const sq = emptyDocument({ format: 'square', background: null, animated: false });
    let d = sq;
    for (const shape of ['triangle', 'heart', 'bubble'] as const)
      d = plus(d, makeShape(d, { shape, w: 40, h: 30, strokeWidth: 2 }, { x: 5, y: 5 }));
    const paths = toSvg(d, {}).match(/<path /g) ?? [];
    expect(paths).toHaveLength(3);
    expect(toSvg(d, {})).toMatch(/d="M[^"]*C[^"]*Z"/);
  });

  it('writes masks in the layer plane: erase black, restore white, soft strokes blurred', () => {
    let d = withRects(1);
    const id = d.layers[0].id;
    d = addMaskStroke(d, id, { op: 'erase', pts: [100, 100, 120, 100], size: 10, hardness: 0.5 });
    d = addMaskStroke(d, id, { op: 'restore', pts: [110, 100], size: 4, hardness: 1 });
    d = addMaskStroke(d, id, { op: 'erase', pts: [90, 100], size: 10, hardness: 0.5 });
    const svg = toSvg(d, {});
    expect(wellFormed(svg)).toBe(true);
    expect(svg).toMatch(/<mask id="m\d+" maskUnits="userSpaceOnUse"/);
    expect(svg).toMatch(/<path d="M[^"]+Z" fill="#000" filter="url\(#b\d+\)"\/>/);
    expect(svg).toMatch(/<path d="M[^"]+Z" fill="#fff"\/>/);
    // the restore stroke cut out of the erase stroke before it, widened, before the blur
    expect(svg).toMatch(/<path d="M[^"]+Z" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round"\/>/);
    expect(svg).toMatch(/<g filter="url\(#b\d+\)"><g mask="url\(#m\d+\)"><path d="M[^"]+Z" fill="#000"\/><\/g><\/g>/);
    expect(svg).toContain('<feGaussianBlur stdDeviation="2.5"/>');
    expect(svg).toMatch(/<g transform="matrix\([^"]+\)" mask="url\(#m\d+\)">/);
  });

  it('writes the shadow, the blur and the gradients with the opacity', () => {
    let d = withRects(2);
    d = withLayer(
      d,
      l => ({
        ...l,
        opacity: 0.5,
        effects: [
          { kind: 'blur', radius: 3 },
          { kind: 'shadow', dx: 4, dy: 5, blur: 6, colour: '#00000080' },
          { kind: 'gradient', from: '#ff0000ff', to: '#0000ffff', angle: 90, radial: false },
        ],
      }),
      0,
    );
    d = withLayer(d, l => ({
      ...l,
      effects: [{ kind: 'gradient', from: '#ff0000ff', to: '#0000ff00', angle: 0, radial: true }],
    }));
    const svg = toSvg(d, {});
    expect(wellFormed(svg)).toBe(true);
    expect(svg).toMatch(
      /<filter id="f\d+" filterUnits="userSpaceOnUse"[^>]*><feGaussianBlur stdDeviation="3"\/><feDropShadow dx="4" dy="5" stdDeviation="3" flood-color="#000000" flood-opacity="0.502"\/><\/filter>/,
    );
    expect(svg).toMatch(/<g opacity="0.5" filter="url\(#f\d+\)">/);
    expect(svg).toMatch(/<linearGradient id="g\d+" gradientUnits="userSpaceOnUse" x1="0" y1="-26" x2="0" y2="26">/);
    expect(svg).toContain('<stop offset="1" stop-color="#0000ff" stop-opacity="0"/>');
    expect(svg).toMatch(/<radialGradient id="g\d+" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="[\d.]+">/);
    expect(svg).toMatch(/<path d="[^"]+" fill="url\(#g\d+\)" stroke=/);
  });

  it('uses ids of its own, never a layer’s', () => {
    const d = withLayer(withRects(1), l => ({ ...l, id: '"><script>x</script>', name: '<b>' }));
    const svg = toSvg(addMaskStroke(d, d.layers[0].id, { op: 'erase', pts: [1, 1], size: 2, hardness: 1 }), {});
    expect(wellFormed(svg)).toBe(true);
    expect(svg).not.toContain('script');
    expect(svg).not.toContain('<b>');
  });
});

describe('why a document cannot be an SVG', () => {
  it('says nothing for vectors, shapes, texts, ink with effects', () => {
    const d = withLayer(textDoc('a'), l => ({ ...l, effects: [{ kind: 'blur', radius: 2 }] }));
    expect(svgBlockers(d)).toEqual([]);
  });

  it('names an image, an animation, a blur zone, each once; hidden layers do not count', () => {
    let d = withImage(withImage(blank(), 'a', 10), 'b', 10);
    expect(svgBlockers(d)).toEqual(['Une image ne passe pas en SVG']);
    d = plus(d, makeZone(d, { shape: 'ellipse', w: 9, h: 9, mode: 'pixelate', amount: 4 }, { x: 5, y: 5 }));
    expect(svgBlockers(d)).toEqual(['Une image ne passe pas en SVG', 'Une zone floue ne passe pas en SVG']);
    const hidden = d.layers.reduce((x, l) => setHidden(x, l.id, true), d);
    expect(svgBlockers(hidden)).toEqual([]);
    const anim = emptyDocument({ format: 'square', background: null, animated: true });
    expect(svgBlockers(anim)).toEqual(['Une animation ne passe pas en SVG']);
    const frames = plus(blank(), makeFrames(blank(), { w: 9, h: 9, source: null, cells: {} }, { x: 5, y: 5 }));
    expect(svgBlockers(frames)).toEqual(['Une animation ne passe pas en SVG']);
  });

  it('names the pixel effects: a glass, a grain', () => {
    const glass = withLayer(textDoc('a'), l => ({ ...l, effects: [{ kind: 'glass', blur: 8 }] }));
    expect(svgBlockers(glass)).toEqual(['L’effet Vitré ne passe pas en SVG']);
    const grain = withLayer(withRects(1), l => ({ ...l, effects: [{ kind: 'grain', amount: 0.3, size: 2 }] }));
    expect(svgBlockers(grain)).toEqual(['L’effet Grain ne passe pas en SVG']);
  });
});
