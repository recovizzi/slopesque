// What lies at a document point, read from the canvas as it is shown (design.md § 6): the top visible layer whose
// object holds it (`hit`: a double click, the eraser, the text tool…), the colour painted there (`sample`: the
// eyedropper — every layer, mask, effect and zone included, the board's background too).
import { Point, type Canvas } from 'fabric';
import { formatColour, type DrawDocument, type Id, type Pt, type Rgba } from '@slopesque/draw';
import type { LayerScene } from './scene';

/** The top visible layer at `p` (null: none). */
export function hitLayer(scene: LayerScene, doc: DrawDocument, p: Pt): Id | null {
  const at = new Point(p.x, p.y);
  for (const l of [...doc.layers].reverse()) {
    const o = scene.objectOf(l.id);
    if (o?.visible && o.containsPoint(at)) return l.id;
  }
  return null;
}

/** The colour the canvas shows at `p` (null: off the board). */
export function sampleColour(canvas: Canvas, doc: DrawDocument, p: Pt): Rgba | null {
  if (p.x < 0 || p.y < 0 || p.x >= doc.canvas.width || p.y >= doc.canvas.height) return null;
  const v = canvas.viewportTransform;
  const k = canvas.getRetinaScaling();
  const [r, g, b, a] = canvas
    .getContext()
    .getImageData(Math.floor((p.x * v[0] + v[4]) * k), Math.floor((p.y * v[3] + v[5]) * k), 1, 1).data;
  return formatColour({ r, g, b, a: a / 255 });
}
