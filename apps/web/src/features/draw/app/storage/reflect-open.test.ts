// Projects saved by an earlier build whose evolving layer no longer reflects its first step (add-draw-motion decision
// 40; the model's fixtures reflect-*.json, made by that build): they open in the app, repaired as they are read, with
// their kept undo steps; the next save writes the repaired document, which opens again as it is.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { ProjectMeta } from './rules';
import { contentOf, opened } from './store';

const fixture = (name: string): unknown =>
  JSON.parse(readFileSync(`../../packages/draw/src/fixtures/${name}.json`, 'utf8'));
const meta: ProjectMeta = {
  id: 'p1',
  name: 'Ancien',
  createdAt: 0,
  openedAt: 0,
  savedAt: 0,
  bytes: 1,
  layers: 1,
  animated: true,
};
const json = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

describe('a project saved with an evolution that no longer reflects its first step', () => {
  test.each(['reflect-d1', 'reflect-d1-points', 'reflect-d1-comp', 'reflect-u1'])('%s opens', name => {
    const p = opened(meta, fixture(name), new Map(), []);
    if (!p.ok) throw new Error(p.issues.join('; '));
    const saved = contentOf({ doc: p.doc, blobs: p.blobs, past: p.past });
    const again = opened(meta, json(saved.doc), new Map(), json(saved.steps) as unknown[]);
    expect(again.ok && json(again.doc)).toEqual(json(p.doc));
  });

  test('its kept undo steps open with it, and are kept again by the next save', () => {
    const { doc, steps } = fixture('reflect-kept') as { doc: unknown; steps: unknown[] };
    const p = opened(meta, doc, new Map(), steps);
    if (!p.ok) throw new Error(p.issues.join('; '));
    expect(p.past).toHaveLength(steps.length);
    const saved = contentOf({ doc: p.doc, blobs: p.blobs, past: p.past });
    expect(saved.steps).toHaveLength(steps.length);
    const again = opened(meta, json(saved.doc), new Map(), json(saved.steps) as unknown[]);
    expect(again.ok && again.past.map(s => json(s.doc))).toEqual(p.past.map(s => json(s.doc)));
  });
});
