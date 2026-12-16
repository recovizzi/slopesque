// The editor's size, measured on its root as it resizes (editor.css reads its classes): narrow (the compact overlay:
// the options above the colours, the layers in a pill), low (the layers in a pill, the tools closer together), short
// (no height to spare: a host's title menu goes right of the tools when narrow — above them while there is room, as in
// a wide editor), the tool column's room (tool-room.ts) and the width of the top bar's right part (a narrow title menu
// stops short of it).
import { useEffect, useState, type RefObject } from 'react';
import { toolRoom } from './overlay/tool-room';

/** Narrower than this: the compact overlay (options above the colours, the layers in a pill). */
export const NARROW = 480;
/** Lower than this: the layers in a pill, the tools closer together. */
export const LOW = 460;
/** Lower than this: short, no height to spare (a 360 × 420 panel's page; a 620 px one is low, not short): a title
 * menu goes beside the tools. */
export const SHORT = 400;

export interface EditorSize {
  narrow: boolean;
  low: boolean;
  short: boolean;
  /** The buttons the tool column has room for (null: all). */
  room: number | null;
  /** The width of the top bar's right part (Annuler … Fermer), in px; 0 before it is measured. */
  top: number;
}

export const UNMEASURED: EditorSize = { narrow: false, low: false, short: false, room: null, top: 0 };

/** The layout's flags for an editor of `width` × `height` px. */
export const layoutOf = (width: number, height: number) => ({
  narrow: width < NARROW,
  low: height < LOW,
  short: height < SHORT,
});

/** The size of the editor `root`, measured again when it, its bottom row (the tool's options) or its top bar change. */
export function useEditorSize(root: RefObject<HTMLElement | null>): EditorSize {
  const [size, setSize] = useState(UNMEASURED);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const top = () => Math.ceil(el.querySelector('.draw-top')?.getBoundingClientRect().width ?? 0);
    const seen = new ResizeObserver(() =>
      setSize({ ...layoutOf(el.clientWidth, el.clientHeight), room: toolRoom(el), top: top() }),
    );
    seen.observe(el);
    for (const part of el.querySelectorAll('.draw-bottom, .draw-top')) seen.observe(part);
    return () => seen.disconnect();
  }, [root]);
  return size;
}
