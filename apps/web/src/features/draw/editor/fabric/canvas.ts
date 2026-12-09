// The editor's Fabric canvas (design.md § 6; openspec add-draw-motion, decision 24, spec « Sélection : le calque choisi
// garde la prise »): Fabric's own, its target finding made the editor's — the chosen object keeps the grab. Fabric
// gives the chosen object its handles wherever they are, and, its objects kept in their stacking order
// (`preserveObjectStacking`), a press on its body to the top-most object there: a small layer chosen under a big one
// could not be moved. Here a press within the chosen object's bounds is its own (a move), even under another; a press
// outside them goes back to Fabric's top-most target (which may then be chosen). Nothing is reordered.
import { ActiveSelection, Canvas, type FabricObject, type TPointerEvent } from 'fabric';
import type { EngineTheme } from '../engine/types';
import type { LayerScene } from './scene';

/** What a press finds (Fabric's target info, as far as the choice goes). */
export interface Found<T> {
  target?: T;
  container?: T;
  subTargets?: T[];
}

/** The target of a press: `chosen` when the press is `within` it (and Fabric found another), else what Fabric found. */
export function grabFirst<T, F extends Found<T>>(found: F, chosen: T | undefined, within: (o: T) => boolean): F {
  if (!chosen || found.target === chosen || !within(chosen)) return found;
  return { ...found, target: chosen, container: chosen, subTargets: [] };
}

export class DrawCanvas extends Canvas {
  override findTarget(e: TPointerEvent) {
    const found = super.findTarget(e);
    if (this.skipTargetFind) return found;
    const at = this.getScenePoint(e);
    const chosen: FabricObject | undefined = this.getActiveObject();
    return grabFirst(found, chosen, o => !!this.searchPossibleTargets([o], at).target);
  }
}

/** The objects of the layers `ids` made Fabric's choice (the visible ones; one, or a multiple selection). */
export function chooseObjects(canvas: Canvas, scene: LayerScene, ids: readonly string[]) {
  const objs = ids.flatMap(id => {
    const o = scene.objectOf(id);
    return o?.visible ? [o] : [];
  });
  if (objs.length === 1) canvas.setActiveObject(objs[0]);
  else if (objs.length > 1) canvas.setActiveObject(new ActiveSelection(objs, { canvas }));
}

/** The editor's canvas in `host`, sized to it (× devicePixelRatio), its selection in the theme's colours. */
export function createCanvas(host: HTMLElement, theme: EngineTheme): DrawCanvas {
  return new DrawCanvas(undefined, {
    width: host.clientWidth,
    height: host.clientHeight,
    enableRetinaScaling: true,
    preserveObjectStacking: true,
    uniformScaling: true,
    renderOnAddRemove: false,
    stopContextMenu: true,
    selectionColor: theme.selection,
    selectionBorderColor: theme.accent,
    selectionLineWidth: 1.5,
  });
}
