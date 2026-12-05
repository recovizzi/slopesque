// The engine's one preview fed by two channels: the tool's and the evolution's, merged (the evolution's ghost under
// the tool's layers, the tool's nodes), one never clearing the other.
import { describe, expect, test } from 'vitest';
import { withRects } from '../test/docs';
import { mergePreviews, showPreview } from './channels';
import type { DrawEngine, MotionPreview, Preview } from './types';

const [ghost, stroke] = withRects(2).layers;
const way: MotionPreview = { path: [{ x: 0, y: 0 }], arc: null, border: { x: 0, y: 0, w: 10, h: 10 } };

/** An engine that only records what it is shown. */
function engine() {
  const shown: (Preview | null)[] = [];
  const e = { preview: (p: Preview | null) => void shown.push(p) } as Pick<DrawEngine, 'preview'>;
  return { e: e as DrawEngine, shown };
}

describe('the preview channels', () => {
  test('merged: the evolution’s layers first, its way kept with the tool’s guides', () => {
    const m = mergePreviews([
      { layers: [ghost], motion: way },
      { layers: [stroke], guides: [] },
    ])!;
    expect(m.layers).toEqual([ghost, stroke]);
    expect(m.motion).toBe(way);
    expect(mergePreviews([])).toBeNull();
  });

  test('a tool’s gesture ending leaves the evolution’s way on the canvas', () => {
    const { e, shown } = engine();
    showPreview(e, 'motion', { layers: [ghost], motion: way });
    showPreview(e, 'tool', { layers: [stroke] });
    expect(shown.at(-1)?.layers).toEqual([ghost, stroke]);
    showPreview(e, 'tool', null);
    expect(shown.at(-1)).toEqual({ layers: [ghost], motion: way });
    showPreview(e, 'motion', null);
    expect(shown.at(-1)).toBeNull();
  });
});
