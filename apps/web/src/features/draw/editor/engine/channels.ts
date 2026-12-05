// The engine shows one preview (`DrawEngine.preview`); the editor has two sources of it, each kept apart here and
// merged into that one: the active tool's (`tool`: a stroke being drawn, a shape dragged, the pen's path, the chosen
// ink stroke) and the evolution's (`motion`: on a step, the other step's ghost, the trajectory, the arc — motion/).
// One never clears the other: a tool ending its gesture leaves the evolution's way on the canvas.
import type { DrawEngine, Preview } from './types';

export type PreviewChannel = 'tool' | 'motion';

const shown = new WeakMap<DrawEngine, Partial<Record<PreviewChannel, Preview | null>>>();

/** The previews of all channels as one: the evolution's under the tool's (its ghost first), the tool's nodes. */
export function mergePreviews(parts: readonly Preview[]): Preview | null {
  if (parts.length < 2) return parts[0] ?? null;
  return {
    layers: parts.flatMap(p => p.layers ?? []),
    guides: parts.flatMap(p => p.guides ?? []),
    marks: parts.flatMap(p => p.marks ?? []),
    nodes: parts.findLast(p => p.nodes)?.nodes,
    motion: parts.findLast(p => p.motion)?.motion,
  };
}

/** This channel's preview (null: none) given to the engine, with the other channel's kept. */
export function showPreview(engine: DrawEngine, channel: PreviewChannel, p: Preview | null) {
  const now = { ...shown.get(engine), [channel]: p };
  shown.set(engine, now);
  engine.preview(mergePreviews([now.motion, now.tool].filter(x => !!x)));
}
