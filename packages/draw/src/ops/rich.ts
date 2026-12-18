// The rich text layer (spec draw-app « Calque texte riche dans le document »; add-book-app design.md § 3, § 5): a box
// holding a text of the rich text's « livre » dialect, shown by a picture its host makes. Its operations: write it
// (`editRich`: its text, vertical alignment, fitting — even locked: a locked box stays in place, its text is still
// written), turn a plain text into a rich one and back (`toRich`, `toPlain`: a paragraph per line, its font, size and
// colour (its transparency too) as its style; back, a text box, what a plain text cannot hold lost, `plainLoses` says so first), size its box
// (`resizeRich`: the text wraps, its size stays — a gesture's scale is folded into the box, `foldScale`), and lay its
// picture (`setRichPicture`). Sizes in the text are points; the host says how many document px make one (`pxPerPt`).
import { estimateText, localBounds, type TextMeasure } from '../geometry/bounds.js';
import { updateLayer } from '../layer-update.js';
import { baseOf, makeRich } from '../layers.js';
import { plainOfRich, richBlobs, richOfLines, type RichAlign, type RunStyle } from '../rich-text.js';
import type { Asset, BlobId, DrawDocument, Id, Layer, RichDoc, RichLayer, TextLayer, VAlign } from '../types.js';

/** A point text's box made a hair larger: the host's text may measure a little wider than the canvas's, and its lines
 *  a little taller than their line height (a run larger than the document's size, on the document's strut). */
const POINT_SLACK = 1.05;

/** What the host's text is measured in: document px per point (a book at 300 dpi: 300 / 72). */
export interface RichScale {
  pxPerPt: number;
}

/** What a run of the host's text that says nothing is written in (the document's own style); Inter 12 pt, black,
 *  when not given. */
export interface RichBase {
  base?: RunStyle;
}

/** A rich layer's text, written again: its document, vertical alignment, fitting; the records of the pictures its
 *  text brings (those its document names and the document has not yet). */
export interface RichPatch {
  doc?: RichDoc;
  valign?: VAlign;
  fit?: RichLayer['fit'];
  assets?: Readonly<Record<BlobId, Asset>>;
}

/** The style of a run that says none. */
const DEFAULT_RUN: RunStyle = { font: 'inter', size: 12, colour: '#000000', bold: false, italic: false };

/** A plain text's default line height (layers.ts `makeText`). */
const LINE_HEIGHT = 1.16;
const round = (n: number, d = 100) => Math.round(n * d) / d;

/** The rich layer written again (a locked one too: only its place is locked); the same document when nothing
 *  changes. The picture is its host's to make again (its key no longer matches). */
export function editRich(doc: DrawDocument, id: Id, patch: RichPatch): DrawDocument {
  const next = updateLayer(doc, id, l => {
    if (l.kind !== 'rich') return l;
    const fit = patch.fit && Number.isFinite(patch.fit.scale) ? patch.fit : undefined;
    const next = {
      ...l,
      ...(patch.doc && { doc: patch.doc }),
      ...(patch.valign && { valign: patch.valign }),
      ...(fit && { fit: { on: fit.on, scale: Math.min(1, Math.max(1e-3, fit.scale)) } }),
    };
    const same =
      next.doc === l.doc && next.valign === l.valign && next.fit.on === l.fit.on && next.fit.scale === l.fit.scale;
    return same ? l : next;
  });
  const brought =
    patch.doc && patch.assets ? richBlobs(patch.doc).filter(b => !doc.assets[b] && patch.assets?.[b]) : [];
  if (next === doc || !brought.length) return next;
  return { ...next, assets: { ...next.assets, ...Object.fromEntries(brought.map(b => [b, patch.assets![b]])) } };
}

/** A rich layer's box, scale 1: a gesture's scale folded into its size (the text wraps, it never grows). */
export function foldScale(l: RichLayer): RichLayer {
  const { scaleX, scaleY } = l.t;
  if (scaleX === 1 && scaleY === 1) return l;
  return { ...l, w: l.w * scaleX, h: l.h * scaleY, t: { ...l.t, scaleX: 1, scaleY: 1 } };
}

/** The rich layer's box of a new size (px), around its centre; a locked one stays. */
export function resizeRich(doc: DrawDocument, id: Id, size: { w: number; h: number }): DrawDocument {
  const ok = (n: number) => Number.isFinite(n) && n > 0;
  if (!ok(size.w) || !ok(size.h)) return doc;
  return updateLayer(doc, id, l =>
    l.kind !== 'rich' || l.locked || (l.w === size.w && l.h === size.h) ? l : { ...l, w: size.w, h: size.h },
  );
}

/** The rich layer's picture, made by its host from its content (`key` names what it was made from; null: none, the
 *  layer shown empty until one comes), with its asset's record. The former picture's record goes once nothing names
 *  it (`pruneAssets`). */
export function setRichPicture(
  doc: DrawDocument,
  id: Id,
  picture: { id: BlobId; asset: Asset } | null,
  key: string | null,
): DrawDocument {
  const next = updateLayer(doc, id, l =>
    l.kind !== 'rich' || (l.picture === (picture?.id ?? null) && l.pictureKey === key)
      ? l
      : { ...l, picture: picture?.id ?? null, pictureKey: key },
  );
  if (next === doc || !picture || doc.assets[picture.id]) return next;
  return { ...next, assets: { ...next.assets, [picture.id]: picture.asset } };
}

/** A text layer's fill as a run's colour, its transparency kept: '#rrggbbff' → '#rrggbb', '#rrggbbaa' as it is. */
const runColour = (fill: string) => (fill.slice(7) === 'ff' ? fill.slice(0, 7) : fill);
/** A run's colour as a text layer's fill: '#rrggbb' opaque, '#rrggbbaa' as it is. */
const fillOf = (colour: string) => (colour.length === 7 ? `${colour}ff` : colour);

/** How tall n lines of the host's text are, in font sizes (its line height, the room between its paragraphs). */
export type RichRoom = (lines: number) => number;

/** A plain text as a rich layer, in the same place: a text box's box and vertical place, a point text's box its text's
 *  (scaled; as tall as the host's lines are — `room` —, a hair larger, so that it holds at its size); a paragraph
 *  per line in its font, size (points) and colour (its transparency kept), bold from 600, italic, aligned as it was; fitted; no picture yet.
 *  An evolution goes (a rich text evolves by its place only). A locked text stays. */
export function toRich(
  doc: DrawDocument,
  id: Id,
  o: RichScale & { measure?: TextMeasure; room?: RichRoom },
): DrawDocument {
  const measure = o.measure ?? estimateText;
  return updateLayer(doc, id, (l): Layer => {
    if (l.kind !== 'text' || l.locked || !(o.pxPerPt > 0)) return l;
    const box = localBounds(l, measure);
    const k = Math.abs(l.t.scaleY);
    const style: RunStyle = {
      font: l.font,
      size: round((l.size * k) / o.pxPerPt),
      colour: runColour(l.fill),
      bold: l.weight >= 600,
      italic: l.italic,
    };
    const leading = l.lineHeight === LINE_HEIGHT ? null : l.lineHeight;
    const lines = l.text.split(/\r\n|\r|\n/).map(text => ({ text, style, align: l.align, leading }));
    const point = !l.box;
    const room = point && o.room ? o.room(lines.length) * l.size : 0;
    const made = makeRich(
      doc,
      {
        w: Math.max(1, (box?.w ?? 1) * (point ? POINT_SLACK : 1) * Math.abs(l.t.scaleX)),
        h: Math.max(1, Math.max(box?.h ?? 1, room) * (point ? POINT_SLACK : 1) * k),
        doc: richOfLines(lines),
        valign: l.box?.valign ?? 'top',
      },
      { x: l.t.x, y: l.t.y },
    );
    return { ...made, ...baseOf(l), t: { ...l.t, scaleX: 1, scaleY: 1 }, motion: null };
  });
}

/** What a plain text could not hold of this rich one: several styles, a block other than a paragraph, a picture
 *  (the host confirms the conversion first). */
export const plainLoses = (l: RichLayer, o: RichBase = {}): boolean => plainOfRich(l.doc, o.base ?? DEFAULT_RUN).lossy;

/** A rich layer as a plain text box, in its box: its lines (a list's items, a quote's lines…), in the first run's
 *  style, aligned as its first paragraph (justified: left), wrapping in the box as it did. What it cannot hold is lost
 *  (`plainLoses`). A locked layer stays. */
export function toPlain(doc: DrawDocument, id: Id, o: RichScale & RichBase): DrawDocument {
  return updateLayer(doc, id, (l): Layer => {
    if (l.kind !== 'rich' || l.locked || !(o.pxPerPt > 0)) return l;
    const base = o.base ?? DEFAULT_RUN;
    const { lines } = plainOfRich(l.doc, base);
    const first = lines[0];
    const style = first?.style ?? base;
    const align: Exclude<RichAlign, 'justify'> = !first || first.align === 'justify' ? 'left' : first.align;
    const text: TextLayer = {
      ...baseOf(l),
      kind: 'text',
      text: lines.map(x => x.text).join('\n'),
      font: style.font,
      size: round(style.size * o.pxPerPt),
      weight: style.bold ? 700 : 400,
      italic: style.italic,
      align,
      lineHeight: first?.leading ?? LINE_HEIGHT,
      box: { w: l.w, h: l.h, valign: l.valign },
      fill: fillOf(style.colour),
      stroke: null,
      motion: null,
    };
    return text;
  });
}
