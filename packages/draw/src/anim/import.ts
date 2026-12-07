// An imported animation (a GIF or an animated WebP, kept as its file) becomes an animated layer whose cells are the
// file's pictures. In a still project, the timeline takes its frames and delays (the project becomes animated); in an
// animated one there is one clock only: the animation is re-timed onto the project's timeline — each project frame
// shows the picture that would be on at that moment, the animation looping when it is shorter (animation.md § 2.5).
import { newId } from '../ids.js';
import { makeFrames, type Placement } from '../layers.js';
import type { OpResult } from '../ops/common.js';
import type { EditorProfile } from '../profile.js';
import type { Cell, DrawDocument, Frame, Id } from '../types.js';
import type { SourceFrame } from './admission.js';
import type { RenderedAsset } from '../rendered.js';
import { timelineRefusal } from './timeline.js';

/** For each project frame (its delay), the index in `source` of the frame shown when it starts, `source` looping
 *  (an empty source or one of no length: its first frame). */
export function retime(source: readonly { ms: number }[], frames: readonly { ms: number }[]): number[] {
  const starts: number[] = [];
  let total = 0;
  for (const s of source) {
    starts.push(total);
    total += Math.max(0, s.ms);
  }
  let t = 0;
  return frames.map(f => {
    let at = 0;
    if (total > 0) {
      const time = t % total;
      let lo = 0;
      let hi = starts.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (starts[mid] <= time) lo = mid;
        else hi = mid - 1;
      }
      at = lo;
    }
    t += Math.max(0, f.ms);
    return at;
  });
}

/** The imported file and what is kept of it (the admission's `kept`, or a plan's; `w` × `h`: the size decoded). */
export interface AnimatedSource {
  asset: RenderedAsset;
  /** The file's pictures. */
  count: number;
  w: number;
  h: number;
  kept: readonly SourceFrame[];
}

const cellOf = (index: number): Cell => ({ base: { from: 'source', index }, stamps: [] });

/** The animated layer of an imported animation, on top (placed at `at`), its file among the assets. Refused without
 *  animation in the profile, without room for a layer, beyond the frames and the length (a still project, whose
 *  timeline it becomes; the admission comes first), or on a still canvas larger than an animation's side (the editor
 *  offers to resize it first). */
export function addAnimatedLayer(
  doc: DrawDocument,
  src: AnimatedSource,
  at: Placement,
  profile: EditorProfile,
): OpResult<{ id: Id }> {
  const anim = profile.animation;
  if (!anim) return { ok: false, refusal: { kind: 'animation' } };
  if (doc.layers.length >= profile.limits.layers)
    return { ok: false, refusal: { kind: 'layers', limit: profile.limits.layers, count: doc.layers.length } };
  if (!src.kept.length) return { ok: true, doc, id: '' };
  let frames: Frame[];
  const cells: Record<Id, Cell> = {};
  if (doc.timeline) {
    frames = doc.timeline.frames;
    const shown = retime(src.kept, frames);
    frames.forEach((f, i) => (cells[f.id] = cellOf(src.kept[shown[i]].index)));
  } else {
    const { width, height } = doc.canvas;
    if (Math.max(width, height) > anim.side)
      return { ok: false, refusal: { kind: 'side', limit: anim.side, width, height } };
    frames = src.kept.map(k => ({ id: newId(), ms: k.ms }));
    const refusal = timelineRefusal(
      frames.length,
      frames.reduce((t, f) => t + f.ms, 0),
      anim,
    );
    if (refusal) return { ok: false, refusal };
    frames.forEach((f, i) => (cells[f.id] = cellOf(src.kept[i].index)));
  }
  const source = { asset: src.asset.id, count: src.count };
  const layer = makeFrames(doc, { w: src.w, h: src.h, source, cells }, at);
  return {
    ok: true,
    doc: {
      ...doc,
      timeline: doc.timeline ?? { frames },
      layers: [...doc.layers, layer],
      assets: { ...doc.assets, [src.asset.id]: src.asset.meta },
    },
    id: layer.id,
  };
}
