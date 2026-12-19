// The soft and perfect bound printer's cover templates: where the sheet folds, where the spine sits, each endpaper
// behind its cover.
import { describe, expect, it } from 'vitest';
import { makeFormat, type Rect } from '../geometry.js';
import { SHAPES } from '../schema/format.js';
import { softCoverTemplate } from './print-soft-cover.js';

describe('the soft cover’s template', () => {
  it('folds in the middle; turned over, each endpaper lies behind its cover, the two meeting at the fold', () => {
    for (const shape of SHAPES) {
      const format = makeFormat(shape, 'print');
      const t = softCoverTemplate(format);
      const { w, h } = format.trimMm;
      expect(t.size).toEqual({ w: 2 * w + 6, h: h + 6 });
      expect(t.folds).toEqual([t.size.w / 2]);
      expect([t.spine, t.spineFace]).toEqual([null, null]);
      expect(t.back.w + t.front.w).toBe(t.size.w);
      // the sheet turned over around its fold's axis: x becomes size.w - x; each endpaper's finished page behind its
      // cover's, the two clips covering the whole sheet
      const behind = (r: Rect) => ({ ...r, x: t.size.w - r.x - r.w });
      const finished = (c: { box: Rect }) => ({ x: c.box.x + 3, y: 3, w, h });
      expect(behind(finished(t.frontInside))).toEqual({ x: t.folds[0], y: 3, w, h });
      expect(behind(finished(t.backInside))).toEqual({ x: 3, y: 3, w, h });
      expect(t.frontInside.clip.w + t.backInside.clip.w).toBe(t.size.w);
      expect(t.backInside.clip.x).toBe(t.folds[0]);
    }
  });
});

describe('the perfect bound cover’s template', () => {
  it('folds at the spine’s edges; the endpapers behind their covers', () => {
    for (const shape of SHAPES) {
      const format = makeFormat(shape, 'print');
      const t = softCoverTemplate(format, 6);
      const { w, h } = format.trimMm;
      expect(t.size).toEqual({ w: 2 * w + 6 + 6, h: h + 6 });
      expect(t.folds).toEqual([3 + w, 3 + w + 6]);
      expect(t.spine).toEqual({ x: 3 + w, y: 0, w: 6, h: h + 6 });
      expect(t.spineFace).toEqual({ x: 3 + w, y: 3, w: 6, h });
      expect(t.front.x).toBe(3 + w + 6);
      expect(t.backInside.box.x + 3).toBe(t.folds[1]);
    }
  });
});
