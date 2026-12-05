// The advanced colour's state and preview: the effects started from the chosen layers', the preview's CSS.
import { DEFAULT_PALETTE, setEffect } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { withRects } from '../test/docs';
import { draftOf, previewLook } from './colour-ops';

describe('the advanced colour’s state', () => {
  test('the effects of the first chosen layer that has some; the others at their defaults, off', () => {
    const d = withRects(2);
    const doc = setEffect(d, [d.layers[1].id], { kind: 'blur', radius: 7 });
    const draft = draftOf(doc.layers, DEFAULT_PALETTE);
    expect(draft.blur).toEqual({ on: true, effect: { kind: 'blur', radius: 7 } });
    expect(draft.shadow.on).toBe(false);
    expect(draft.gradient.effect).toMatchObject({ from: DEFAULT_PALETTE.primary, to: DEFAULT_PALETTE.secondary });
    expect(draftOf([], DEFAULT_PALETTE).blur.on).toBe(false);
  });

  test('the preview: the colour, or the gradient between the two (CSS angles start upwards); blur, then shadow', () => {
    const draft = draftOf([], DEFAULT_PALETTE);
    expect(previewLook(DEFAULT_PALETTE, 'primary', '#112233ff', draft)).toEqual({
      fill: '#112233ff',
      filter: 'none',
      backdrop: 'none',
      grain: null,
    });
    const on = {
      ...draft,
      gradient: { on: true, effect: { ...draft.gradient.effect, angle: 0 } },
      blur: { on: true, effect: { kind: 'blur' as const, radius: 3 } },
      shadow: { on: true, effect: { kind: 'shadow' as const, dx: 1, dy: 2, blur: 8, colour: '#00000080' } },
    };
    const look = previewLook(DEFAULT_PALETTE, 'secondary', '#112233ff', on);
    expect(look.fill).toBe(`linear-gradient(90deg, ${DEFAULT_PALETTE.primary}, #112233ff)`);
    expect(look.filter).toBe('blur(3px) drop-shadow(1px 2px 8px #00000080)');
    const radial = { ...on, gradient: { on: true, effect: { ...on.gradient.effect, radial: true } } };
    expect(previewLook(DEFAULT_PALETTE, 'primary', '#112233ff', radial).fill).toMatch(/^radial-gradient\(circle/);
  });

  test('the preview of a glass (a blur of the checkerboard behind) and of a grain (its settings)', () => {
    const draft = draftOf([], DEFAULT_PALETTE);
    const on = {
      ...draft,
      glass: { on: true, effect: { kind: 'glass' as const, blur: 12 } },
      grain: { on: true, effect: { kind: 'grain' as const, amount: 0.5, size: 3 } },
    };
    const look = previewLook(DEFAULT_PALETTE, 'primary', '#ffffff66', on);
    expect(look.backdrop).toBe('blur(12px)');
    expect(look.grain).toEqual({ kind: 'grain', amount: 0.5, size: 3 });
  });
});
