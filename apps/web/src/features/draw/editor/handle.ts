// The handle the host gets (design.md § 4): the document as it is, what it is made of (for the export window), and
// its pictures — the still from the off-screen renderer, the SVG of a vector work. The animation (M4) comes later.
import { svgBlockers, toSvg, type DrawDocument } from '@slopesque/draw';
import { measureText } from './fonts/measure';
import { svgFonts } from './fonts/svg-fonts';
import { stillBox } from './still';
import type { DrawRenderer } from './engine/types';
import { blobsOf, type EditorStore } from './store/store';
import type { DrawEditorHandle, DrawInfo } from './types';

export function drawInfo(doc: DrawDocument): DrawInfo {
  const blockers = svgBlockers(doc);
  const box = stillBox(doc);
  return {
    vectorOnly: blockers.length === 0,
    svgBlockers: blockers,
    frames: doc.timeline?.frames.length ?? 1,
    width: box.w,
    height: box.h,
    layers: doc.layers.length,
  };
}

export function editorHandle(store: EditorStore, renderer: DrawRenderer): DrawEditorHandle {
  const doc = () => store.getState().history.present;
  return {
    document: doc,
    info: () => drawInfo(doc()),
    still: o => {
      const d = doc();
      return renderer.still(d, blobsOf(d, store.getState().blobs), {
        maxSide: o.maxSide,
        type: o.type,
        quality: o.quality,
        frame: o.frame ?? store.getState().frame,
      });
    },
    animation: () => Promise.reject(new Error('DrawEditorHandle.animation: not yet (M4)')),
    svg: async () => {
      const d = doc();
      return svgBlockers(d).length ? null : toSvg(d, await svgFonts(d), { measure: measureText });
    },
  };
}
