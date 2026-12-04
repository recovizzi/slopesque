// Opening and creating documents. `parseDocument` validates a stored document (its schema, then what the schema
// cannot say: unique ids, spans and cells on existing frames, stamps and assets that exist) and never throws: a
// refused document does not open, it is reported and kept. `emptyDocument` is the creation window's result.
import { fitSide, formatSize, type Size } from './formats.js';
import { newId } from './ids.js';
import { makeFrames } from './layers.js';
import { DEFAULT_PALETTE } from './palette.js';
import { FULL_PROFILE, type EditorProfile } from './profile.js';
import { DocumentSchema } from './schema.js';
import { GRID_STEP } from './geometry/snap.js';
import type { DrawDocument, FormatKey, Layer, Rgba } from './types.js';

export type ParseResult = { ok: true; doc: DrawDocument } | { ok: false; issues: string[] };

function blobsOf(l: Layer): string[] {
  if (l.kind === 'image') return [l.asset];
  if (l.kind !== 'frames') return [];
  const cells = Object.values(l.cells).flatMap(c => (c.base.from === 'flat' ? [c.base.asset] : []));
  return l.source ? [l.source.asset, ...cells] : cells;
}

/** What the schema cannot check: references between the document's parts. */
function references(doc: DrawDocument): string[] {
  const issues: string[] = [];
  const frames = new Set(doc.timeline?.frames.map(f => f.id) ?? []);
  if (doc.timeline && frames.size !== doc.timeline.frames.length) issues.push('timeline: duplicate frame ids');
  const ids = new Set<string>();
  const check = (l: Layer, where: string) => {
    if (l.span && 'from' in l.span && !(frames.has(l.span.from) && frames.has(l.span.to)))
      issues.push(`${where}: span on unknown frames`);
    for (const b of blobsOf(l)) if (!doc.assets[b]) issues.push(`${where}: unknown asset ${b}`);
    if (l.kind === 'frames')
      for (const [f, cell] of Object.entries(l.cells)) {
        if (!frames.has(f)) issues.push(`${where}: cell of unknown frame ${f}`);
        for (const s of cell.stamps) if (!doc.stamps[s]) issues.push(`${where}: unknown stamp ${s}`);
      }
  };
  doc.layers.forEach((l, i) => {
    if (ids.has(l.id)) issues.push(`layers[${i}]: duplicate id ${l.id}`);
    ids.add(l.id);
    check(l, `layers[${i}]`);
  });
  for (const [id, s] of Object.entries(doc.stamps)) check(s.element, `stamps.${id}`);
  return issues;
}

/** A stored document, validated; never throws. */
export function parseDocument(json: unknown): ParseResult {
  const r = DocumentSchema.safeParse(json);
  if (!r.success)
    return { ok: false, issues: r.error.issues.map(i => `${i.path.join('.') || '(root)'}: ${i.message}`) };
  const issues = references(r.data);
  return issues.length ? { ok: false, issues } : { ok: true, doc: r.data };
}

export interface NewDocument {
  format: FormatKey;
  /** null: transparent. */
  background: Rgba | null;
  /** The « Animation » choice: a timeline of one blank frame and an empty animated layer (when the profile allows). */
  animated: boolean;
  /** « Libre » started from a picture: its size (`freeSizeFor`), capped to the side allowed. */
  size?: Size;
}

/** A new document: the format's size (capped to the animation's side when animated), the default palette and view. */
export function emptyDocument(o: NewDocument, profile: EditorProfile = FULL_PROFILE): DrawDocument {
  const anim = o.animated ? profile.animation : null;
  const side = anim ? anim.side : profile.limits.side;
  const size = o.format === 'free' && o.size ? fitSide(o.size, side) : fitSide(formatSize(o.format, anim), side);
  const doc: DrawDocument = {
    v: 1,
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
