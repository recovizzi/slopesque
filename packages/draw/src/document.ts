// Opening and creating documents. `parseDocument` migrates a stored document (upgrade.ts: v1, v2 → v3), checks its
// schema, repairs an evolving layer saved without reflecting its first step (anim/repair.ts), then validates what the
// schema cannot say, over the layer tree: frame ids unique in the whole document, layer ids in the whole tree, spans,
// cells and evolution steps on the frames of their level, steps in order and of their layer's kind, the layer
// reflecting the first, a pinned layer alone and first in its level (none in a stamp), stamps and assets that exist —
// and never throws: a refused document does not open, it is reported and kept. `emptyDocument` is the creation
// window's result.
import { fitSide, formatSize, type Size } from './formats.js';
import { newId } from './ids.js';
import { makeFrames } from './layers.js';
import { DEFAULT_PALETTE } from './palette.js';
import type { EditorProfile } from './profile.js';
import { DocumentSchema } from './schema.js';
import { DOCUMENT_VERSION } from './schema/parts.js';
import { reflectsStart } from './anim/pose.js';
import { repairDocument } from './anim/repair.js';
import { GRID_STEP } from './geometry/snap.js';
import { layerBlobs, treeFrameIds } from './levels/tree.js';
import type { DrawDocument, FormatKey, Id, Layer, Rgba, Timeline } from './types.js';
import { upgradeDocument } from './upgrade.js';

/** `doc`: the document to work on; `read`: the document as stored, before its repair (the same object when it needed
 *  none) — the kept undo steps are differences from it (kept-history.ts `restoreHistory`). */
export type ParseResult = { ok: true; doc: DrawDocument; read: DrawDocument } | { ok: false; issues: string[] };

/** A level's frames: id → index (none: a still level). */
type LevelFrames = ReadonlyMap<Id, number> | null;

/** The steps of an evolution: on frames of the level, distinct and in its order, of the layer's kind, the layer
 *  reflecting the first; none in a still level. */
function motionIssues(l: Layer, frames: LevelFrames, where: string): string[] {
  if (!l.motion) return [];
  if (!frames) return [`${where}: an evolution in a still level`];
  const issues: string[] = [];
  let last = -1;
  for (const [k, key] of l.motion.keys.entries()) {
    const i = frames.get(key.frame);
    if (i === undefined) issues.push(`${where}: step ${k} on unknown frame ${key.frame}`);
    else if (i <= last) issues.push(`${where}: step ${k} out of order`);
    else last = i;
    if (key.pose.kind !== l.kind) issues.push(`${where}: step ${k} of another kind (${key.pose.kind})`);
  }
  if (!reflectsStart(l)) issues.push(`${where}: does not reflect its first step`);
  return issues;
}

/** What the schema cannot check: references between the document's parts, over the layer tree (design.md § 1). */
function references(doc: DrawDocument): string[] {
  const issues: string[] = [];
  const allFrames = treeFrameIds(doc);
  if (new Set(allFrames).size !== allFrames.length) issues.push('timeline: duplicate frame ids');
  const known = new Set(allFrames);
  const ids = new Set<Id>();
  const check = (l: Layer, frames: LevelFrames, where: string) => {
    const has = (f: Id) => (frames ? frames.has(f) : known.has(f));
    if (l.span && 'from' in l.span && !(has(l.span.from) && has(l.span.to)))
      issues.push(`${where}: span on unknown frames`);
    if (l.kind !== 'comp')
      for (const b of layerBlobs(l)) if (!doc.assets[b]) issues.push(`${where}: unknown asset ${b}`);
    if (l.kind === 'frames')
      for (const [f, cell] of Object.entries(l.cells)) {
        if (!has(f)) issues.push(`${where}: cell of unknown frame ${f}`);
        for (const s of cell.stamps) if (!doc.stamps[s]) issues.push(`${where}: unknown stamp ${s}`);
      }
  };
  const level = (layers: readonly Layer[], timeline: Timeline | null, where: string) => {
    const frames: LevelFrames = timeline && new Map(timeline.frames.map((f, i) => [f.id, i]));
    layers.forEach((l, i) => {
      const w = `${where}[${i}]`;
      if (l.pin && i > 0) issues.push(`${w}: pinned at the bottom, not first`);
      if (ids.has(l.id)) issues.push(`${w}: duplicate id ${l.id}`);
      ids.add(l.id);
      check(l, frames ?? new Map(), w);
      issues.push(...motionIssues(l, frames, w));
      if (l.kind === 'frames' && !frames) issues.push(`${w}: an animated layer in a still level`);
      if (l.kind === 'comp') level(l.layers, l.timeline, `${w}.layers`);
    });
  };
  level(doc.layers, doc.timeline, 'layers');
  for (const [id, s] of Object.entries(doc.stamps)) {
    const where = `stamps.${id}`;
    if (s.element.kind === 'comp') issues.push(`${where}: a composition`);
    if (s.element.motion) issues.push(`${where}: an evolution`);
    if (s.element.pin) issues.push(`${where}: pinned`);
    check(s.element, null, where);
  }
  return issues;
}

/** A stored document, migrated to the current version (`upgradeDocument`: a v1 document is read as v2), repaired
 *  (`repairDocument`), then validated; never throws. The document it gives is always of the current version. */
export function parseDocument(json: unknown): ParseResult {
  const r = DocumentSchema.safeParse(upgradeDocument(json));
  if (!r.success)
    return { ok: false, issues: r.error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`) };
  const doc = repairDocument(r.data);
  const issues = references(doc);
  return issues.length ? { ok: false, issues } : { ok: true, doc, read: r.data };
}

export interface NewDocument {
  format: FormatKey;
  /** null: transparent. */
  background: Rgba | null;
  /** The « Animation » choice: a timeline of one blank frame and an empty animated layer (when the profile allows). */
  animated: boolean;
  /** « Libre » started from a picture: its size (`freeSizeFor`), capped to the side allowed; « Fixe »: its host's,
   *  as it is. */
  size?: Size;
}

/** The size of a new canvas: « Fixe » its host's (whole pixels), « Libre » the size given capped to `side`, another
 *  format its own capped to `side`. */
function newSize(o: NewDocument, side: number): Size {
  if (o.format === 'fixed' && o.size)
    return { width: Math.max(1, Math.round(o.size.width)), height: Math.max(1, Math.round(o.size.height)) };
  return o.format === 'free' && o.size ? fitSide(o.size, side) : formatSize(o.format, side);
}

/** A new document: the format's size (capped to the animation's side when animated), the default palette and view. */
export function emptyDocument(o: NewDocument, profile: EditorProfile): DrawDocument {
  const anim = o.animated ? profile.animation : null;
  const side = anim ? anim.side : profile.limits.side;
  const size = newSize(o, side);
  const doc: DrawDocument = {
    v: DOCUMENT_VERSION,
    canvas: { format: o.format, width: size.width, height: size.height, background: o.background },
    layers: [],
    timeline: null,
    stamps: {},
    assets: {},
    palette: DEFAULT_PALETTE,
    view: { grid: 'off', step: GRID_STEP, guides: true },
  };
  if (!anim) return doc;
  const frame = { id: newId(), ms: anim.delay.initial };
  const layer = makeFrames(
    doc,
    { w: size.width, h: size.height, source: null, cells: { [frame.id]: { base: { from: 'blank' }, stamps: [] } } },
    { x: size.width / 2, y: size.height / 2 },
  );
  return { ...doc, timeline: { frames: [frame] }, layers: [layer] };
}
