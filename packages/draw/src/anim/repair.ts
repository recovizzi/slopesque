// Reading a document whose evolving layer does not reflect its first step (openspec add-draw-motion, decision 40,
// design.md § 2). A stored document can hold one: an edit on the « Début » frame written to the layer only, its
// « Début » étape left as it was; an evolving layer copied on another frame and pasted where nothing else evolved, the
// layer holding that frame's state. The two cannot be told apart (a pasted state may be exactly what an edit on the
// « Début » leaves), and the layer is what every frame up to the « Début » shows: so the « Début » étape takes the
// layer's pose, as an edit on that étape does (frame-edit.ts) — its frame, ease and text mode kept, a turn read by its
// shortest way (the passage leaving it travelling that much less), the étapes of a shape made vectors when the layer
// is one (the Points tool) —, and every in-between frame is computed again from it. The layer itself never changes;
// the other étapes keep their poses. Every level of the tree is repaired. An evolution that cannot be — its étapes off
// the level's frames or out of order, of several kinds, of a kind the layer cannot be — is left as it is, and
// `parseDocument` refuses it. Pure, with structural sharing: a document with nothing to repair is given back as it is.
import type { DrawDocument, Layer, Motion, Timeline } from '../types.js';
import { stepIndices } from './motion.js';
import { poseOf, reflectsStart, vectorPose, withMotion } from './pose.js';
import { mod360, turnStep } from './rotation.js';

/** The shortest signed turn from angle a to angle b, in (−180, 180]. */
const shortest = (a: number, b: number) => {
  const d = mod360(b - a);
  return d > 180 ? d - 360 : d;
};

/** The « Début » étape set to the layer's pose (see the head comment); null: it cannot be. */
function debutOnLayer(l: Layer, motion: Motion): Layer | null {
  const kind = motion.keys[0].pose.kind;
  if (l.kind !== kind && !(l.kind === 'vector' && kind === 'shape')) return null;
  const keys = l.kind === kind ? motion.keys : motion.keys.map(k => ({ ...k, pose: vectorPose(k.pose, l.id) }));
  const start = keys[0].pose;
  const pose = poseOf(l, start.kind === 'text' ? start.mode : 'auto');
  const turned = turnStep({ keys }, 0, shortest(start.t.rotation, pose.t.rotation)).keys.slice();
  turned[0] = { ...turned[0], pose };
  return withMotion(l, { keys: turned });
}

/** The layer of a level reflecting its first step again (the same layer when it does, or when it cannot). */
function repairLayer(view: DrawDocument, l: Layer): Layer {
  const motion = l.motion;
  if (!motion || !view.timeline || reflectsStart(l)) return l;
  const kinds = new Set(motion.keys.map(k => k.pose.kind));
  const at = stepIndices(view, l);
  if (kinds.size !== 1 || at.some((i, k) => i < 0 || (k > 0 && i <= at[k - 1]))) return l;
  const repaired = debutOnLayer(l, motion);
  return repaired && reflectsStart(repaired) ? repaired : l;
}

/** A level's layers repaired, compositions inside included (the same list when none changes). */
function repairLevel(doc: DrawDocument, layers: Layer[], timeline: Timeline | null): Layer[] {
  const view: DrawDocument = { ...doc, layers, timeline };
  const out = layers.map(l => {
    const inner = l.kind === 'comp' ? repairLevel(doc, l.layers, l.timeline) : null;
    const own = l.kind === 'comp' && inner && inner !== l.layers ? { ...l, layers: inner } : l;
    return repairLayer(view, own);
  });
  return out.every((l, i) => l === layers[i]) ? layers : out;
}

/** The document with every evolving layer reflecting its first step (see the head comment). */
export function repairDocument(doc: DrawDocument): DrawDocument {
  const layers = repairLevel(doc, doc.layers, doc.timeline);
  return layers === doc.layers ? doc : { ...doc, layers };
}
