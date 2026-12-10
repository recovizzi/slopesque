// A frame's thumbnail is drawn again when what the frame shows changed: a composition showing another of its own frames
// (the parent's delays moved the clock) is another picture, so another signature.
import { compose, framesOf, FULL_PROFILE, levelRecipe, setDelays, withinLevel } from '@slopesque/draw';
import { expect, test } from 'vitest';
import { evolving } from '../test/levels';
import { frameSignature } from './thumbs';

test('a composition on another inner frame gives another signature', () => {
  const e = evolving(6);
  const made = withinLevel(e.doc, [], v => compose(v, [e.id], [], FULL_PROFILE), FULL_PROFILE);
  if (!made.ok) throw new Error('refused');
  const before = made.doc;
  const frames = framesOf(before).map(f => f.id);
  const r = setDelays(before, [frames[0]], 400, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  const after = r.doc;
  const shown = (d: typeof before, i: number) =>
    levelRecipe(d, i).steps.flatMap(s => (s.kind === 'comp' ? [s.inner] : []));
  // the picture of the frame 3 really changed: its inner recipe is another one
  expect(shown(after, 2)[0]).not.toBe(shown(before, 2)[0]);
  const a = frameSignature(before, frames[2])!;
  const b = frameSignature(after, frames[2])!;
  // the thumbnails' cache compares the parts by identity
  expect(a.length === b.length && a.every((x, k) => x === b[k])).toBe(false);
});
