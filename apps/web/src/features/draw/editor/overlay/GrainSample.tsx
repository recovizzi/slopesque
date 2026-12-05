// The grain in the advanced colour's preview: the engine's very noise (`grainNoise`, the model's), a few tiles wide,
// each grain `size` px (stretched without smoothing), over the sample at the grain's amount times the colour's
// opacity — as the engine lays it on the layer, inside it, its opacity kept.
import { useEffect, useRef } from 'react';
import { GRAIN_TILE, grainNoise } from '@slopesque/draw';
import { cssVars } from '../../../../design';

/** Tiles side by side: wide enough for the sample at a grain of 1 px. */
const TILES = 4;

export function GrainSample({ amount, size, alpha }: { amount: number; size: number; alpha: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const tile = new ImageData(grainNoise(), GRAIN_TILE, GRAIN_TILE);
    for (let i = 0; i < TILES; i++) ctx.putImageData(tile, i * GRAIN_TILE, 0);
  }, []);
  return (
    <canvas
      ref={canvas}
      className="draw-advanced-grain"
      width={GRAIN_TILE * TILES}
      height={GRAIN_TILE}
      aria-hidden="true"
      style={cssVars({ 'draw-grain-width': `${GRAIN_TILE * TILES * size}px`, 'draw-grain-opacity': amount * alpha })}
    />
  );
}
