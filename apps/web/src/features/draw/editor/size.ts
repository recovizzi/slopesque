// The editor's size, measured on its root as it resizes (editor.css reads its classes): narrow (the compact overlay:
// the options above the colours, the layers in a pill), low (the layers in a pill, the tools closer together), short
// (no height to spare: when narrow, a host's title menu goes right of the tools, which rise into the top row — the menu
// above them while there is room, as in a wide editor), the tool column's room (tool-room.ts) and the width of the top bar's right part (a narrow title menu
// stops short of it).
import { useEffect, useState, type RefObject } from 'react';
import { toolRoom } from './overlay/tool-room';

/** Narrower than this: the compact overlay (options above the colours, the layers in a pill). */
export const NARROW = 480;
/** Lower than this: the layers in a pill, the tools closer together. */
export const LOW = 460;
/** Lower than this: short, no height to spare (a 360 × 420 panel's page; a 620 px one is low, not short): narrow, a
 * title menu goes beside the tools, which rise into the top row. */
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
    let flags = '',
      again = 0;
    const measure = () => {
      const layout = layoutOf(el.clientWidth, el.clientHeight);
      setSize({ ...layout, room: toolRoom(el), top: top() });
      // a new layout moves the tool column (beside a title menu, a short editor's tools rise into its top row: editor.css): its room is measured
      // again once that layout is drawn
      const now = JSON.stringify(layout);
      if (now === flags) return;
      flags = now;
      cancelAnimationFrame(again);
      again = requestAnimationFrame(() => (again = requestAnimationFrame(measure)));
    };
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    for (const part of el.querySelectorAll('.draw-bottom, .draw-top')) seen.observe(part);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(again);
    };
  }, [root]);
  return size;
}
