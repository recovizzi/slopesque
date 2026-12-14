// The handle the host gets (design.md § 4): the whole document as it is (wherever the editor is; the project's current
// frame), what it is made of (for the export window), and its pictures — the still from the off-screen renderer, the SVG of a vector work, an animation's animated WebP, APNG
// or GIF (anim/encode.ts), each frame from the renderer, a part of the board (`box`: a book's page without its bleed) —,
// the chosen layers, and an operation of the model applied as a step (a host's panel: a layer's place, its opacity).
import { frameIndex, svgBlockers, toSvg, type DrawDocument } from '@slopesque/draw';
import { encodeApng, encodeGif, encodeWebp, estimateWebp, type FrameRendering } from './anim/encode';
import { workerGif } from './anim/gif';
import { currentMeasure } from './fonts/measure';
import { middleFrames } from './motion/model';
import { svgFonts } from './fonts/svg-fonts';
import { PICTURE_QUALITY, stillBox } from './still';
import { SVG_BLOCKER_TEXT } from './svg-blockers';
import type { DrawRenderer } from './engine/render-types';
import { blobsOf } from './store/kept';
import type { EditorStore } from './store/state';
import type { DrawEditorHandle, DrawInfo } from './types';
import { frameDoc, rootDoc, rootFrame } from './store/levels';
import { openRich } from './rich/session';

function drawInfo(doc: DrawDocument, frame: string | null = null): DrawInfo {
  const blockers = svgBlockers(doc);
  const box = stillBox(doc);
  return {
    vectorOnly: blockers.length === 0,
    svgBlockers: blockers.map(b => SVG_BLOCKER_TEXT[b]),
    frames: doc.timeline?.frames.length ?? 1,
    frame: doc.timeline ? Math.max(0, frame ? frameIndex(doc, frame) : 0) + 1 : null,
    width: box.w,
    height: box.h,
    layers: doc.layers.length,
  };
}

/** The document's frames rendered at `maxSide` (the document and its blobs as they are now). */
function rendering(store: EditorStore, renderer: DrawRenderer, maxSide: number | null): FrameRendering {
  const doc = rootDoc(store.getState());
  const blobs = blobsOf(doc, store.getState().blobs);
  return {
    frames: doc.timeline?.frames ?? [],
    middles: middleFrames(doc),
    picture: (frame, type) => renderer.still(doc, blobs, { maxSide, type, quality: PICTURE_QUALITY, frame }),
    pixels: frame => renderer.pixels(doc, blobs, { maxSide, frame }),
  };
}

export function editorHandle(store: EditorStore, renderer: DrawRenderer): DrawEditorHandle {
  const doc = () => rootDoc(store.getState());
  return {
    document: doc,
    info: () => drawInfo(doc(), rootFrame(store.getState())),
    still: o => {
      const d = doc();
      return renderer.still(d, blobsOf(d, store.getState().blobs), {
        maxSide: o.maxSide,
        type: o.type,
        quality: o.quality,
        frame: o.frame ?? rootFrame(store.getState()),
        ...(o.box && { box: o.box }),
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
      return svgBlockers(d).length ? null : toSvg(d, await svgFonts(d), { measure: currentMeasure() });
    },
    selection: () => [...store.getState().selection],
    select: ids => {
      const s = store.getState();
      const here = new Set(frameDoc(s).layers.map(l => l.id));
      s.select(ids.filter(id => here.has(id)));
    },
    apply: (op, o) => {
      const s = store.getState();
      return s.apply(op(frameDoc(s)), {
        ...(o?.blobs && { blobs: o.blobs }),
        ...(o?.gesture !== undefined && { gesture: o.gesture }),
      });
    },
    write: id => openRich(store, id),
  };
}
