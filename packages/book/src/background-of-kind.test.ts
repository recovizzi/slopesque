// A stage background changed to another kind keeps what means the same in both.
import { describe, expect, it } from 'vitest';
import { backgroundOfKind, STAGE_SWATCHES } from './schema/presentation.js';

describe('backgroundOfKind', () => {
  it('keeps what means the same from one kind to another', () => {
    const starry = { kind: 'starry', density: 0.8, intensity: 'normal' } as const;
    expect(backgroundOfKind('snow', starry)).toEqual({ kind: 'snow', density: 0.8, intensity: 'normal' });
    expect(backgroundOfKind('solid', starry)).toEqual({ kind: 'solid', color: STAGE_SWATCHES[0], intensity: 'normal' });
    const solid = { kind: 'solid', color: '#112233', intensity: 'subtle' } as const;
    expect(backgroundOfKind('starry', solid)).toEqual({ kind: 'starry', density: 0.5, intensity: 'subtle' });
    expect(backgroundOfKind('solid', solid)).toBe(solid);
  });
});
