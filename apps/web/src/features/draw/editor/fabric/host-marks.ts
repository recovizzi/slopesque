// The host's marks over the layers (host.ts `HostMarks`; a book's page: its bleed, its trim, its safe area, a cover's
// fold): its zones veiled, then its lines — the safe area's dashed in the accent, a fold or a hinge dashed, the trim
// plain —, one screen px wide whatever the zoom, in the theme's colours. Never in a rendering: the interactive canvas
// only.
import type { Canvas } from 'fabric';
import type { EngineTheme } from '../engine/types';
import type { MarkLine, HostMarks } from '../host';

const LINE = 1;
const DASH = 6;
/** Far enough past any board for a line across it. */
const FAR = 1e6;

const dashed = (l: MarkLine) => l.style !== 'solid';

export function paintHostMarks(ctx: CanvasRenderingContext2D, canvas: Canvas, m: HostMarks, theme: EngineTheme) {
  if (!m.shown || (!m.lines.length && !m.zones.length)) return;
  const v = canvas.viewportTransform;
  const z = canvas.getZoom();
  ctx.save();
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5]);
  ctx.fillStyle = theme.markZone;
  for (const { rect } of m.zones) ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.lineWidth = LINE / z;
  for (const l of m.lines) {
    ctx.strokeStyle = l.style === 'accent' ? theme.markSafe : theme.markLine;
    ctx.setLineDash(dashed(l) ? [DASH / z, DASH / z] : []);
    ctx.beginPath();
    if (l.axis === 'x') {
      ctx.moveTo(l.at, -FAR);
      ctx.lineTo(l.at, FAR);
    } else {
      ctx.moveTo(-FAR, l.at);
      ctx.lineTo(FAR, l.at);
    }
    ctx.stroke();
  }
  ctx.restore();
}
