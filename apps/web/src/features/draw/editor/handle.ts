// The handle the host gets (design.md § 4): the document as it is, what it is made of (for the export window), and
// its pictures — the still from the off-screen renderer, the SVG of a vector work, an animation's animated WebP, APNG
// or GIF (anim/encode.ts), each frame from the renderer.
import { frameIndex, svgBlockers, toSvg, type DrawDocument } from '@slopesque/draw';
import { encodeApng, encodeGif, encodeWebp, estimateWebp, type FrameRendering } from './anim/encode';
import { workerGif } from './anim/gif';
import { measureText } from './fonts/measure';
import { svgFonts } from './fonts/svg-fonts';
import { stillBox } from './still';
import type { DrawRenderer } from './engine/types';
import { blobsOf, type EditorStore } from './store/store';
import type { DrawEditorHandle, DrawInfo } from './types';

/** WebP's quality for an animation's frames (design.md § 9: 0.92, the same as the panel's still pictures). */
export const ANIMATION_QUALITY = 0.92;

export function drawInfo(doc: DrawDocument, frame: string | null = null): DrawInfo {
  const blockers = svgBlockers(doc);
  const box = stillBox(doc);
  return {
    vectorOnly: blockers.length === 0,
    svgBlockers: blockers,
    frames: doc.timeline?.frames.length ?? 1,
    frame: doc.timeline ? Math.max(0, frame ? frameIndex(doc, frame) : 0) + 1 : null,
    width: box.w,
    height: box.h,
    layers: doc.layers.length,
  };
}

/** The document's frames rendered at `maxSide` (the document and its blobs as they are now). */
function rendering(store: EditorStore, renderer: DrawRenderer, maxSide: number | null): FrameRendering {
  const doc = store.getState().history.present.doc;
  const blobs = blobsOf(doc, store.getState().blobs);
  return {
    frames: doc.timeline?.frames ?? [],
    picture: (frame, type) => renderer.still(doc, blobs, { maxSide, type, quality: ANIMATION_QUALITY, frame }),
    pixels: frame => renderer.pixels(doc, blobs, { maxSide, frame }),
  };
}

export function editorHandle(store: EditorStore, renderer: DrawRenderer): DrawEditorHandle {
  const doc = () => store.getState().history.present.doc;
  return {
    document: doc,
    info: () => drawInfo(doc(), store.getState().frame),
    still: o => {
      const d = doc();
      return renderer.still(d, blobsOf(d, store.getState().blobs), {
        maxSide: o.maxSide,
        type: o.type,
        quality: o.quality,
        frame: o.frame ?? store.getState().frame,
      });
    },
    animation: o => {
      const r = rendering(store, renderer, o.maxSide);
      if (!r.frames.length) return Promise.reject(new Error('animation: a still work'));
      if (o.as === 'gif') return encodeGif(r, workerGif({ dither: o.dither }), o.onProgress);
      return o.as === 'apng' ? encodeApng(r, o.onProgress) : encodeWebp(r, o.onProgress);
    },
    animationWeight: o => estimateWebp(rendering(store, renderer, o.maxSide)),
    svg: async () => {
      const d = doc();
      return svgBlockers(d).length ? null : toSvg(d, await svgFonts(d), { measure: measureText });
    },
  };
}
