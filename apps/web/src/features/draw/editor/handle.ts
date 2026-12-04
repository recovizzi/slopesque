// The handle the host gets (design.md § 4): the document as it is, what it is made of (for the export window), and
// its pictures — the still from the off-screen renderer. The animation (M4) and the SVG (M3) come later.
import type { DrawDocument, LayerKind } from '@slopesque/draw';
import type { DrawRenderer } from './engine/types';
import { blobsOf, type EditorStore } from './store/store';
import type { DrawEditorHandle, DrawInfo } from './types';

/** Why a layer kind cannot go into an SVG (French, as the export window says it).
 *  To move into the package with its SVG serializer (M3, 3.1): `svgBlockers(doc)`. */
const SVG_BLOCKERS: Partial<Record<LayerKind, string>> = {
  image: 'Une image ne passe pas en SVG',
  frames: 'Une animation ne passe pas en SVG',
  zone: 'Une zone floue ne passe pas en SVG',
};

export function drawInfo(doc: DrawDocument): DrawInfo {
  const blockers = [...new Set(doc.layers.flatMap(l => SVG_BLOCKERS[l.kind] ?? []))];
  return {
    vectorOnly: blockers.length === 0,
    svgBlockers: blockers,
    frames: doc.timeline?.frames.length ?? 1,
    width: doc.canvas.width,
    height: doc.canvas.height,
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
    svg: () => Promise.resolve(null), // TODO(M3, 3.1): the package's SVG serializer when `vectorOnly`
  };
}
