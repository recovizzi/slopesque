// Snapping while a layer is resized (spec « Grille, aimantation et repères »): the edge or corner being dragged snaps to
// the guides and the grid, the opposite side stays where it is. Done in the unrotated plane only (a turned layer's
// handles move along its own axes: it resizes free), and not from the centre (Alt). A uniform scale (a corner, a locked
// ratio or Maj) follows the axis that snapped by the smaller step, so the proportions stay.
import type { FabricObject, Transform } from 'fabric';
import type { Guide, Id } from '@slopesque/draw';
import type { Snapper } from '../engine/types';

/** What a resize needs of Fabric's transform and of the pointer event. */
export type ResizeTransform = Pick<Transform, 'corner' | 'originX' | 'originY'> & {
  original: { scaleX: number; scaleY: number };
};
export interface ResizeKeys {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

/** Which edges a handle drags: `l`/`r` and `t`/`b`, from Fabric's corner name (tl, mr, mb…). */
export function draggedEdges(corner: string) {
  return {
    x: corner.includes('l') ? 'l' : corner.includes('r') ? 'r' : null,
    y: corner.includes('t') ? 't' : corner.includes('b') ? 'b' : null,
  } as const;
}

/** Snaps the resize `t` of `target`; the guides to draw (none: not snapped, or exempt). */
export function snapResize(
  target: FabricObject,
  t: ResizeTransform,
  e: ResizeKeys,
  snap: Snapper,
  moving: readonly Id[],
): readonly Guide[] {
  if (e.ctrlKey || e.metaKey || e.altKey || Math.abs(target.angle % 360) > 0.01) return [];
  const edges = draggedEdges(t.corner);
  if (!edges.x && !edges.y) return [];
  const b = target.getBoundingRect();
  const at = {
    x: edges.x === 'r' ? b.left + b.width : b.left,
    y: edges.y === 'b' ? b.top + b.height : b.top,
  };
  const r = snap({ x: at.x, y: at.y, w: 0, h: 0 }, moving);
  if (!r) return [];
  // the size each axis would have, as a factor of today's
  const dx = edges.x ? (edges.x === 'l' ? -r.dx : r.dx) : 0;
  const dy = edges.y ? (edges.y === 't' ? -r.dy : r.dy) : 0;
  let fx = b.width ? 1 + dx / b.width : 1;
  let fy = b.height ? 1 + dy / b.height : 1;
  let axes = { x: !!edges.x && !!r.dx, y: !!edges.y && !!r.dy };
  const uniform = Math.abs(target.scaleX / target.scaleY - t.original.scaleX / t.original.scaleY) < 1e-3;
  if (uniform && edges.x && edges.y) {
    const useX = axes.x && (!axes.y || Math.abs(dx) <= Math.abs(dy));
    fx = fy = useX ? fx : fy;
    axes = { x: useX, y: !useX && axes.y };
  }
  if (!axes.x && !axes.y) return [];
  const pin = target.getPointByOrigin(t.originX, t.originY);
  target.set({ scaleX: target.scaleX * fx, scaleY: target.scaleY * fy });
  target.setPositionByOrigin(pin, t.originX, t.originY);
  target.setCoords();
  return r.guides.filter(g => (g.axis === 'x' ? axes.x : axes.y));
}
