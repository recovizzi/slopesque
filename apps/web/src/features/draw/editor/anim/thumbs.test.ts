// The strip's thumbnails (add-draw-app 4.6): a frame rendered once, ≈ 48 px high (twice for a dense screen), again
// only when what it shows changed (another frame's change leaves it), the old URL revoked; all revoked at the close.
import { makeShape, setSpan } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { blank, plus } from '../test/docs';
import { FrameThumbs, frameSignature } from './thumbs';

const tick = () => new Promise(r => setTimeout(r, 0));

function setup() {
  let doc = animatedDoc(3);
  const sizes: (number | null)[] = [];
  const asked: string[] = [];
  const revoked: string[] = [];
  let n = 0;
  const thumbs = new FrameThumbs(
    {
      still: (_d, _b, o) => {
        asked.push(o.frame ?? '');
        sizes.push(o.maxSide);
        return Promise.resolve(new Blob([], { type: 'image/png' }));
      },
    },
    () => ({ doc, blobs: new Map() }),
    { create: () => `url${++n}`, revoke: u => void revoked.push(u) },
  );
  return { thumbs, asked, sizes, revoked, doc: () => doc, set: (d: typeof doc) => (doc = d) };
}

describe('the frame thumbnails', () => {
  test('rendered once per picture, again when it changes; the old URL revoked', async () => {
    const t = setup();
    const [f1, f2] = t.doc().timeline!.frames.map(f => f.id);
    let told = 0;
    t.thumbs.subscribe(() => told++);
    expect(t.thumbs.url(f1!)).toBeNull();
    t.thumbs.want(f1!);
    t.thumbs.want(f2!);
    await tick();
    expect(t.asked).toEqual([f1, f2]);
    expect(t.sizes[0]).toBe(96); // a square of 800: 96 px, 48 px shown on a dense screen
    expect(t.thumbs.url(f1!)).toBe('url1');
    expect(told).toBe(2);
    t.thumbs.want(f1!); // nothing changed
    await tick();
    expect(t.asked).toHaveLength(2);
    // a shape visible on frame 2 only: frame 2 changes, frame 1 does not
    const withShape = plus(
      t.doc(),
      makeShape(t.doc(), { shape: 'rect', w: 10, h: 10, strokeWidth: 1 }, { x: 5, y: 5 }),
    );
    const shape = withShape.layers.at(-1)!.id;
    t.set(setSpan(withShape, shape, [f2!]));
    t.thumbs.want(f1!);
    t.thumbs.want(f2!);
    await tick();
    expect(t.asked).toEqual([f1, f2, f2]);
    expect(t.revoked).toEqual(['url2']);
    expect(t.thumbs.url(f2!)).toBe('url3');
    t.thumbs.close();
    expect(t.revoked).toEqual(['url2', 'url1', 'url3']);
    expect(t.thumbs.url(f1!)).toBeNull();
  });

  test('a still document has no frame to show', () => {
    expect(frameSignature(blank(), 'x')).toBeNull();
  });
});
