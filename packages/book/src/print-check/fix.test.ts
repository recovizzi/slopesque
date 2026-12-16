// The print check's fixes (spec F-097, TS-IMP-05): each one applied leaves no alert of its rule, keeps what it must
// (the band's other edges, the image's centre), and never moves a locked layer.
import { makeImage } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import type { Page } from '../schema/page.js';
import { px } from '../units.js';
import { printCheck } from './check.js';
import { applyPrintFix } from './fix.js';
import { boxOf, imageDpi } from './measure.js';
import { ASSET, bookIn, image, pageAt, rect, rich, withAsset, withLayers } from './test-support.js';
import { printZones } from './zones.js';

const screen = bookIn('screen');

/** The page with the fix of its first alert of `rule` applied. */
function fixed(page: Page, rule: string): Page {
  const alert = printCheck(page, screen).find(a => a.rule === rule);
  if (!alert) throw new Error(`no ${rule} alert`);
  return { ...page, draw: applyPrintFix(page.draw, alert, printZones(page, screen)) };
}
const box = (page: Page, i = -1) => boxOf(page.draw, page.draw.layers.at(i)!)!;

describe('« Étendre jusqu’au fond perdu »', () => {
  const p = pageAt(1);
  it('a band touching the bottom cut grows down to the drawing’s edge, its top and sides kept', () => {
    const page = withLayers(p, rect(p, 20, 180, 150, 3 + 216 - 180));
    const before = box(page);
    const after = fixed(page, 'bleed');
    expect(printCheck(after, screen)).toEqual([]);
    const b = box(after);
    expect(b.y).toBeCloseTo(before.y, 6);
    expect(b.x).toBeCloseTo(before.x, 6);
    expect(b.w).toBeCloseTo(before.w, 6);
    expect(b.y + b.h).toBeGreaterThanOrEqual(after.draw.canvas.height - 0.01);
  });

  it('an image grows in its proportions, its far edge kept', () => {
    const l = image(p, 3000, 100, 120, { scaleX: 0.5, scaleY: 0.5 });
    // its right edge at the fore-edge's cut: 100 mm + 1500 / 2 px
    const page = withAsset(withLayers(p, { ...l, t: { ...l.t, x: px(3 + 216) - 750 } }), 3000);
    const after = fixed(page, 'bleed');
    expect(printCheck(after, screen).filter(a => a.rule === 'bleed')).toEqual([]);
    const [b0, b1] = [box(page), box(after)];
    expect(b1.x).toBeCloseTo(b0.x, 6);
    expect(b1.w / b1.h).toBeCloseTo(1, 6);
  });

  it('a turned layer grows in its proportions too', () => {
    const turned = withLayers(p, rect(p, 20, 150, 100, 20, 0, { rotation: 10 }));
    const l = turned.draw.layers.at(-1)!;
    const b = box(turned);
    // moved down until its box touches the bottom cut
    const page = withLayers(p, { ...l, t: { ...l.t, y: l.t.y + px(3 + 216) - (b.y + b.h) } });
    expect(printCheck(page, screen).map(a => a.rule)).toEqual(['bleed']);
    const after = fixed(page, 'bleed');
    expect(printCheck(after, screen)).toEqual([]);
    const t = after.draw.layers.at(-1)!.t;
    expect(t.scaleX).toBeCloseTo(t.scaleY, 9);
    expect(t.rotation).toBe(10);
  });
});

describe('« Rentrer dans la zone de sécurité »', () => {
  const p = pageAt(1);
  it('a text in the margin moves into the safety zone, its size kept', () => {
    const page = withLayers(p, rich(p, 0, 50, 60, 20));
    const after = fixed(page, 'safe');
    expect(printCheck(after, screen)).toEqual([]);
    expect(box(after).w).toBeCloseTo(box(page).w, 6);
    expect(box(after).x).toBeCloseTo(px(3 + 8), 6);
  });
  it('a text bigger than the zone is made smaller to fit in it', () => {
    const page = withLayers(p, rich(p, 0, 0, 230, 40));
    const after = fixed(page, 'safe');
    expect(printCheck(after, screen)).toEqual([]);
    expect(box(after).w).toBeCloseTo(px(216 - 8 - 5), 6);
  });
  it('a cover’s element leaves the hinge', () => {
    const front = pageAt(0);
    const page = withLayers(front, rect(front, 4, 100, 20, 20));
    const after = fixed(page, 'hinge');
    expect(printCheck(after, screen)).toEqual([]);
  });
});

describe('« Réduire l’image »', () => {
  it('the image made smaller around its centre to 300 dpi', () => {
    const p = pageAt(1);
    const page = withAsset(withLayers(p, image(p, 800, 111, 111, { scaleX: 2, scaleY: 2 })), 800);
    const after = fixed(page, 'resolution');
    const l = after.draw.layers.at(-1)!;
    expect(imageDpi(after.draw, l)).toBeCloseTo(300, 6);
    expect(l.t.x).toBeCloseTo(px(111), 6);
    expect(printCheck(after, screen).filter(a => a.rule === 'resolution')).toEqual([]);
  });
});

describe('the page’s background (« Image de fond »)', () => {
  /** Page 1 with a background as the Page tab sets it: a 1000 px picture covering the page, pinned, locked. */
  function background(): Page {
    const p = withAsset(pageAt(1), 1000);
    const { width: w, height: h } = p.draw.canvas;
    const k = Math.max(w, h) / 1000;
    const l = makeImage(p.draw, { asset: ASSET, w: 1000, h: 1000 }, { x: w / 2, y: h / 2, scaleX: k, scaleY: k });
    return { ...p, draw: { ...p.draw, layers: [{ ...l, name: 'Fond', pin: 'bottom', locked: true }] } };
  }

  it('its alert has its fix, as an image’s; applied, it stays pinned and locked', () => {
    const page = background();
    const [alert] = printCheck(page, screen);
    expect(alert).toMatchObject({ rule: 'resolution', fix: 'shrink-image' });
    const after = fixed(page, 'resolution');
    const l = after.draw.layers[0]!;
    expect(imageDpi(after.draw, l)).toBeCloseTo(300, 6);
    expect(l).toMatchObject({ pin: 'bottom', locked: true, t: { x: page.draw.layers[0]!.t.x } });
    expect(printCheck(after, screen).filter(a => a.rule === 'resolution')).toEqual([]);
  });

  it('a locked layer that is not the background: still no fix', () => {
    const page = background();
    const pinned = { ...page, draw: { ...page.draw, layers: [{ ...page.draw.layers[0]!, pin: null }] } };
    expect(printCheck(pinned, screen)[0]).toMatchObject({ rule: 'resolution', fix: null });
  });
});

describe('what a fix never does', () => {
  it('moves nothing locked, and nothing when the alert has no fix or its layer is gone', () => {
    const p = pageAt(1);
    const page = withLayers(p, rich(p, 0, 50, 60, 20));
    const [alert] = printCheck(page, screen);
    const zones = printZones(page, screen);
    const locked = { ...page.draw, layers: page.draw.layers.map(l => ({ ...l, locked: true })) };
    expect(applyPrintFix(locked, alert, zones)).toBe(locked);
    expect(applyPrintFix(page.draw, { ...alert, fix: null }, zones)).toBe(page.draw);
    expect(applyPrintFix(page.draw, { ...alert, layerIds: ['gone'] }, zones)).toBe(page.draw);
  });
});
