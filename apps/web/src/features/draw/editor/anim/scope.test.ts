// The strip's scope, pure: Image, Sélection (one frame chosen: the current one), Toutes.
import { describe, expect, test } from 'vitest';
import { animated, frameIds } from '../test/anim';
import { scopeFrames, SCOPES } from './scope';

describe('scopeFrames', () => {
  const doc = animated(10);
  const f = frameIds(doc);

  test('Image: the current frame; Toutes: every frame; Sélection: the span', () => {
    const keys = { a: f[2], b: f[6] };
    expect(scopeFrames(doc, 'frame', f[4], keys)).toEqual([f[4]]);
    expect(scopeFrames(doc, 'all', f[4], keys)).toEqual(f);
    expect(scopeFrames(doc, 'selection', f[4], keys)).toEqual(f.slice(2, 7));
  });

  test('Sélection with one frame chosen is the current one (the playhead may have moved)', () => {
    expect(scopeFrames(doc, 'selection', f[5], { a: f[1], b: f[1] })).toEqual([f[5]]);
    expect(scopeFrames(doc, 'selection', f[5], null)).toEqual([f[5]]);
  });

  test('a frame that is gone, or no frame: nothing for Image', () => {
    expect(scopeFrames(doc, 'frame', null, null)).toEqual([]);
    expect(scopeFrames(doc, 'frame', 'gone', null)).toEqual([]);
  });

  test('the choices, in the strip’s order', () => {
    expect(SCOPES.map(s => s.label)).toEqual(['Image', 'Sélection', 'Toutes']);
  });
});
