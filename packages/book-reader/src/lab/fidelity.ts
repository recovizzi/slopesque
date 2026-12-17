// The colour fidelity of the engine (spec T-133): the demo book's colour chart shown, each patch read on the canvas
// (the middle of the patch, a few pixels averaged) and compared with its colour in the document (CIEDE2000). The test
// mode's scene (no grain, the same seed) gives the same numbers every time; the bound is checked by the e2e.
import { CHART, chartPage } from '../demo/index.js';
import type { BookEngine } from '../engine/engine.js';
import { screenPoint } from '../engine/test-api.js';
import { deltaE2000, hexRgb, rgbLab, type Rgb } from './colour.js';

export interface PatchReading {
  hex: string;
  /** The colour read on the canvas, `#rrggbb`. */
  read: string;
  deltaE: number;
}

export interface ColourCheck {
  mean: number;
  max: number;
  patches: PatchReading[];
}

/** The mean CIEDE2000 a test accepts (Q6-12: the scene's light counts). */
export const FIDELITY_MAX_MEAN = 6;

const STEP_MS = 1000 / 60;
const RADIUS = 2;

const hex = (c: Rgb) => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** The engine at rest on `position`, its pictures on the GPU (its own loop moves it; the test's clock is moved here). */
async function settle(e: BookEngine, position: number): Promise<void> {
  e.goTo(position);
  for (let i = 0; i < 600 && (e.busy() || e.store.pending()); i++) {
    if (e.test) {
      e.tick(STEP_MS);
      e.uploads();
    }
    await new Promise(r => setTimeout(r, 10));
  }
  e.uploads();
}

/** The mean colour of the canvas around a point (CSS pixels, `radius` device pixels round it), read just after a
 *  picture is drawn. */
export function readAround(e: BookEngine, x: number, y: number, radius = RADIUS): Rgb {
  const gl = e.stage.renderer.getContext();
  const { h, dpr } = e.stage.size;
  const side = 2 * radius + 1;
  const px = new Uint8Array(side * side * 4);
  gl.readPixels(
    Math.round(x * dpr) - radius,
    Math.round((h - y) * dpr) - radius,
    side,
    side,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    px,
  );
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) sum[c]! += px[i + c]!;
  const n = side * side;
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}

/** The demo book's colour chart measured (the engine shows that spread after). */
export async function colourFidelity(e: BookEngine): Promise<ColourCheck> {
  const chart = chartPage(e.dims.sheets);
  await settle(e, chart.position);
  e.draw();
  const patches = CHART.map(p => {
    // the chart's picture is a left page here: its left edge is the page's outer edge
    const at = screenPoint(e, { side: chart.side, u: 1 - p.x, v: 1 - p.y });
    const read = readAround(e, at.x, at.y);
    return { hex: p.hex, read: hex(read), deltaE: deltaE2000(rgbLab(hexRgb(p.hex)), rgbLab(read)) };
  });
  const values = patches.map(p => p.deltaE);
  return { mean: values.reduce((a, b) => a + b, 0) / values.length, max: Math.max(...values), patches };
}
