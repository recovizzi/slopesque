// The view's tools, in the « ⋯ »: Main (H) moves the view by dragging, like Space + drag; Loupe (Z) zooms in where it
// clicks (Alt: out). Neither changes the document.
import { defineTool, type PointerTool, type ToolContext } from './types';

/** The Loupe's step. */
const ZOOM_STEP = 1.5;

export const handTool = defineTool({
  id: 'hand',
  label: 'Main',
  icon: 'hand',
  group: 'rare',
  keys: [{ key: 'h', label: 'Main' }],
  defaults: {},
  engine: { kind: 'pointer', cursor: 'grab' },
  pointer(ctx: ToolContext<object>): PointerTool {
    let from: { x: number; y: number } | null = null;
    return {
      down: e => void (from = e.screen),
      move: e => {
        if (!from) return;
        ctx.view.panBy(e.screen.x - from.x, e.screen.y - from.y);
        from = e.screen;
      },
      up: () => void (from = null),
      cancel: () => void (from = null),
    };
  },
  help: { body: 'Glisser déplace la vue, sans rien bouger. Espace maintenu fait de même avec tous les outils.' },
});

export const zoomTool = defineTool({
  id: 'zoom',
  label: 'Loupe',
  icon: 'zoomIn',
  group: 'rare',
  keys: [{ key: 'z', label: 'Loupe' }],
  defaults: {},
  engine: { kind: 'pointer', cursor: 'zoom-in' },
  pointer: (ctx: ToolContext<object>): PointerTool => ({
    down: () => {},
    move: () => {},
    up: e => ctx.view.zoomBy(e.alt ? 1 / ZOOM_STEP : ZOOM_STEP, e.screen),
  }),
  help: {
    body: 'Un clic zoome à cet endroit, Alt + clic dézoome. La molette et le pincement zooment aussi, avec tous les outils.',
  },
});
