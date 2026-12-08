// The pointer on the interactive canvas, whatever the mode: the wheel (and a touchpad's pinch, a wheel with Ctrl)
// zooms at the pointer; Space held + drag moves the view; in pointer mode, the gestures go to the active tool, in
// document coordinates (and the canvas' own px, for the view's tools: Main, Loupe); a double click, in any mode. The
// cursor follows the mode and Space (`cursorOf`).
import type { Canvas, Point, TPointerEvent, TPointerEventInfo } from 'fabric';
import type { Pt } from '@slopesque/draw';
import type { EngineMode, EnginePointer } from '../engine/types';
import type { FabricView } from './view';

export interface PointerHost {
  mode(): EngineMode;
  spaceHeld(): boolean;
  view: FabricView;
  pointer(e: EnginePointer): void;
  /** A double click, in any mode (document px). */
  doubleClick(p: Pt): void;
}

/** The canvas' cursor in a mode, Space held or not. */
export const cursorOf = (m: EngineMode, held: boolean): string =>
  held ? 'grab' : m.kind === 'pointer' ? m.cursor : m.kind === 'text' ? 'text' : 'default';

/** Selecting, finding targets and the cursor of the canvas, in a mode, Space held or not (a text being written is
 *  found alone, out of select mode). */
export function applyInteraction(canvas: Canvas, m: EngineMode, held: boolean, writing: boolean) {
  const selecting = m.kind === 'select' && !held;
  canvas.selection = selecting;
  canvas.skipTargetFind = !selecting && !writing;
  canvas.defaultCursor = cursorOf(m, held);
  canvas.setCursor(canvas.defaultCursor);
}

/** A wheel's zoom factor: a notch ≈ 10 %, a pinch (Ctrl) faster. */
export const wheelFactor = (deltaY: number, pinch: boolean) => Math.pow(0.999, deltaY * (pinch ? 4 : 1));

const keys = (e: TPointerEvent) => ({ shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey });

export function attachPointer(canvas: Canvas, host: PointerHost) {
  let panFrom: Point | null = null;
  let pressed = false;
  const emit = (type: EnginePointer['type'], o: TPointerEventInfo) =>
    host.pointer({
      type,
      p: { x: o.scenePoint.x, y: o.scenePoint.y },
      screen: { x: o.viewportPoint.x, y: o.viewportPoint.y },
      ...keys(o.e),
    });

  canvas.on('mouse:wheel', ({ e }) => {
    e.preventDefault();
    e.stopPropagation();
    const at = canvas.getViewportPoint(e);
    host.view.zoomBy(wheelFactor(e.deltaY, e.ctrlKey), { x: at.x, y: at.y });
  });
  canvas.on('mouse:down', o => {
    if (host.spaceHeld()) {
      panFrom = o.viewportPoint;
      canvas.setCursor('grabbing');
      return;
    }
    if (host.mode().kind !== 'pointer') return;
    pressed = true;
    emit('down', o);
  });
  canvas.on('mouse:move', o => {
    if (panFrom) {
      const p = o.viewportPoint;
      host.view.panBy(p.x - panFrom.x, p.y - panFrom.y);
      panFrom = p;
      return;
    }
    if (host.mode().kind === 'pointer') emit('move', o);
  });
  canvas.on('mouse:up', o => {
    if (panFrom) {
      panFrom = null;
      canvas.setCursor(host.spaceHeld() ? 'grab' : canvas.defaultCursor);
      return;
    }
    if (!pressed) return;
    pressed = false;
    emit('up', o);
  });
  canvas.on('mouse:dblclick', ({ scenePoint }) => host.doubleClick({ x: scenePoint.x, y: scenePoint.y }));
}
