// The session of a tool that adds a layer by dragging a box (Formes, Zone): the press refused at the layer limit, the
// layer previewed as the pointer moves, added when it is released (the model's addLayer, visible on the strip's scope).
// Formes snaps its ends to the guides and the grid (Ctrl: free) and previews the guides; Zone does not.
import { addLayer, type Guide, type Layer, type LayerKind, type Pt } from '@slopesque/draw';
import type { DragModifiers } from './shape-drag';
import type { PointerTool, ToolContext } from './types';

export interface BoxSpec<O extends object> {
  /** The kind of layer the drag adds (the limit's message). */
  adding: LayerKind;
  /** The layer from the press to the pointer (null: too small to draw). */
  make(ctx: ToolContext<O>, from: Pt, to: Pt, m: DragModifiers): Layer | null;
  /** Its ends snap to the guides and the grid. */
  snap: boolean;
}

export function boxSession<O extends object>(ctx: ToolContext<O>, spec: BoxSpec<O>): PointerTool {
  let from: Pt | null = null;
  let guides: Guide[] = [];
  const at = (e: { p: Pt; ctrl: boolean }) => {
    if (!spec.snap) return e.p;
    const p = ctx.snap(e.p, e.ctrl);
    guides = p.guides;
    return p;
  };
  const stop = () => {
    from = null;
    ctx.preview(null);
  };
  return {
    down(e) {
      if (ctx.refuseFull(spec.adding)) return;
      from = at(e);
    },
    move(e) {
      if (!from) return;
      const layer = spec.make(ctx, from, at(e), e);
      const layers = layer ? [layer] : [];
      ctx.preview(spec.snap ? { layers, guides } : { layers });
    },
    up(e) {
      if (!from) return;
      const layer = spec.make(ctx, from, at(e), e);
      stop();
      if (layer)
        ctx.apply(addLayer(ctx.doc(), layer, ctx.profile), { select: [layer.id], adding: spec.adding, onScope: true });
    },
    cancel: stop,
  };
}
