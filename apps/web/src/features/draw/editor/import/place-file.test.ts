// A file put into a document, for both ways it arrives (the open editor, the creation window): the layers' place and
// the room counted as the caller says.
import { FULL_PROFILE } from '@slopesque/draw';
import { describe, expect, test, vi } from 'vitest';
import { withRects } from '../test/docs';
import { placeRaster } from './place-file';

vi.mock('../../../../lib/keep-picture', async original => ({
  ...(await original<typeof import('../../../../lib/keep-picture')>()),
  // no canvas here: the picture kept as it is, 640 × 480
  compressPicture: async (blob: Blob) => ({
    id: 'c'.repeat(64),
    blob,
    asset: { mime: 'image/webp', w: 640, h: 480, bytes: blob.size },
  }),
}));

const file = new Blob(['picture']);

describe('a picture in a work', () => {
  test('on top by default, at `index` when given, its bytes with it', async () => {
    const doc = withRects(2);
    const top = await placeRaster(() => doc, file, 0, FULL_PROFILE);
    if (!top.result.ok) throw new Error('refused');
    expect(top.result.doc.layers.at(-1)?.kind).toBe('image');
    expect(top.result.layers).toHaveLength(1);
    expect(top.blobs.get('c'.repeat(64))).toBe(file);
    const under = await placeRaster(() => doc, file, 0, FULL_PROFILE, { index: 0 });
    if (!under.result.ok) throw new Error('refused');
    expect(under.result.doc.layers[0]?.kind).toBe('image');
  });

  test('past the layers’ limit: the refusal, nothing added', async () => {
    const full = withRects(FULL_PROFILE.limits.layers);
    const r = await placeRaster(() => full, file, 0, FULL_PROFILE);
    expect(r.result.ok).toBe(false);
  });
});
