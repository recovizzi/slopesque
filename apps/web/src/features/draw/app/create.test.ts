// A new project from an animated picture (add-draw-app 4.5): « Animation » left on, the project's timeline is the
// file's (its kept frames and delays), its canvas the animation's (« Libre » at the picture's size, 800 px at most),
// one animated layer over the file kept as it is, contained and at the picture's angle; no empty « Animation » layer.
import { FULL_PROFILE } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { buildProject } from './create';
import type { Picture } from './picture';

const file = new Blob(['GIF89a-and-more'], { type: 'image/gif' });
const picture: Picture = {
  blob: file,
  name: 'chat.gif',
  width: 1000,
  height: 500,
  rotation: 0,
  animated: true,
  url: 'blob:x',
  vector: null,
};

describe('a project from an animated picture', () => {
  test('its timeline, its canvas and its one animated layer', async () => {
    const read = { file, type: 'image/gif', info: { w: 1000, h: 500, count: 30, delays: [] } };
    const kept = [0, 2, 4].map(index => ({ index, ms: 120 }));
    const { doc, blobs } = await buildProject(
      { format: 'free', animated: true, background: null },
      picture,
      FULL_PROFILE,
      { read, admitted: { w: 640, h: 320, kept } },
    );
    expect(doc.canvas).toMatchObject({ width: 800, height: 400 });
    expect(doc.timeline?.frames.map(f => f.ms)).toEqual([120, 120, 120]);
    expect(doc.layers).toHaveLength(1);
    const layer = doc.layers[0]!;
    if (layer.kind !== 'frames') throw new Error('not animated');
    expect(layer).toMatchObject({ w: 640, h: 320, source: { count: 30 } });
    expect(Object.values(layer.cells).map(c => c.base)).toEqual(kept.map(k => ({ from: 'source', index: k.index })));
    expect(layer.t).toMatchObject({ x: 400, y: 200, scaleX: 1.25 });
    expect(blobs.get(layer.source!.asset)).toBe(file);
    expect(doc.assets[layer.source!.asset]).toMatchObject({ mime: 'image/gif', w: 1000, h: 500 });
  });
});
