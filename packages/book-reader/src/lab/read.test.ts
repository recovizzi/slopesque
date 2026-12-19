// The lab's pixel checks' common parts, without WebGL: two readings compared channel by channel, and a picture drawn
// with objects hidden after the pose — shown again after it, the engine's other pose hooks still run.
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { changedPixels, drawWithout } from './read.js';

const rgba = (...px: number[][]) => Uint8Array.from(px.flatMap(p => [...p, 255]));

describe('two readings compared', () => {
  it('counts the pixels changed past the step on any channel, the alpha left out, and the largest change', () => {
    const a = rgba([10, 10, 10], [100, 100, 100], [0, 0, 0], [50, 50, 50]);
    const b = rgba([10, 10, 10], [100, 130, 100], [0, 0, 24], [50, 50, 75]);
    expect(changedPixels(a, b, 24)).toEqual({ changed: 2, worst: 30 });
    expect(changedPixels(a, a, 0)).toEqual({ changed: 0, worst: 0 });
  });
});

describe('a picture drawn without some objects', () => {
  /** An engine's pose hooks and its picture: the pose shows every object, then the hooks run. */
  function engine(objects: Object3D[]) {
    const hooks = new Set<() => void>();
    const seen: boolean[][] = [];
    return {
      seen,
      hooks,
      onPose(hook: () => void) {
        hooks.add(hook);
        return () => void hooks.delete(hook);
      },
      draw() {
        for (const o of objects) o.visible = true;
        for (const h of hooks) h();
        seen.push(objects.map(o => o.visible));
      },
    };
  }

  it('hides them after the pose, shows them again, and leaves the other hooks in place', () => {
    const [a, b] = [new Object3D(), new Object3D()];
    const e = engine([a, b]);
    let debug = 0;
    e.onPose(() => debug++);
    const read = drawWithout(
      e,
      () => [b],
      () => 'read',
    );
    expect(read).toBe('read');
    expect(e.seen).toEqual([[true, false]]);
    expect(b.visible).toBe(true);
    expect(e.hooks.size).toBe(1);
    e.draw();
    expect(debug).toBe(2);
    expect(e.seen.at(-1)).toEqual([true, true]);
  });
});
