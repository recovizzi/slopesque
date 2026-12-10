// A layer's thumbnail in its row: the layer alone (a composition: its first frame), rendered off screen (the
// editor's renderer) in its own box and drawn contained on a small canvas over a checkerboard, with its kind's icon
// in the corner. Made again a moment after the layer changes (a slider dragged renders once, at its end); the last
// picture stays until the next.
import { useEffect, useRef } from 'react';
import {
  compFrameAt,
  compView,
  levelRecipe,
  rasterBox,
  stepsBox,
  type DrawDocument,
  type Layer,
  type Rect,
} from '@slopesque/draw';
import { currentMeasure } from '../fonts/measure';
import { Icon } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { KIND_ICONS } from './model';
import { frameDoc } from '../store/levels';

/** The canvas's pixels (twice its 28 px, for a sharp picture). */
const SIDE = 56;
const DELAY_MS = 150;

/** The box of what the layer draws (a composition: its first frame's content, through its matrix). */
function thumbBox(layer: Layer, doc: DrawDocument): Rect | null {
  if (layer.kind !== 'comp') return rasterBox([layer]);
  const at = compFrameAt(doc, layer, doc.timeline ? 0 : null);
  const measure = currentMeasure();
  const inner = levelRecipe(compView(doc, layer), at, { measure });
  return stepsBox([{ kind: 'comp', layer, inner }], doc.canvas, undefined, measure);
}

export function LayerThumb({ layer }: { layer: Layer }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useEditor(s => s.renderer);
  const blobs = useEditor(s => s.blobs);
  const store = useEditorStore();

  useEffect(() => {
    const el = canvas.current;
    const box = thumbBox(layer, frameDoc(store.getState()));
    if (!el || !renderer || !box) return;
    let alive = true;
    const timer = setTimeout(() => {
      renderer
        .layers([layer], blobs, box, {
          maxSide: SIDE,
          type: 'image/png',
          at: { doc: frameDoc(store.getState()), frame: null },
        })
        .then(p => createImageBitmap(p.blob))
        .then(bitmap => {
          const ctx = alive ? el.getContext('2d') : null;
          if (ctx) {
            const k = Math.min(SIDE / bitmap.width, SIDE / bitmap.height);
            const w = bitmap.width * k;
            const h = bitmap.height * k;
            ctx.clearRect(0, 0, SIDE, SIDE);
            ctx.drawImage(bitmap, (SIDE - w) / 2, (SIDE - h) / 2, w, h);
          }
          bitmap.close();
        })
        .catch(() => {}); // no picture: the checkerboard and the icon stay
    }, DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [layer, blobs, renderer, store]);

  return (
    <span className="draw-layer-thumb">
      <canvas ref={canvas} width={SIDE} height={SIDE} />
      <span className="draw-layer-kind">
        <Icon name={KIND_ICONS[layer.kind]} />
      </span>
    </span>
  );
}
