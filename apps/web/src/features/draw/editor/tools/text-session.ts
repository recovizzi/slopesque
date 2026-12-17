// The Texte tool's gestures on the canvas (spec « Texte et polices »), away from any text (the engine keeps those for
// itself): a click writes a point text there, at once; a press dragged past a few pixels draws a rectangle (its ends
// snapped as Formes' are, Ctrl: free) that becomes a text box once released — its text wraps in it, resizing it never
// scales the text, a full box shrinks it (the model's text-box.ts) —: in an editor that writes rich texts (a book's
// page) a rich text box, written in the host's box at once, else a plain one written in place. Both start in the
// tool's style — its font, its size in points (the profile's `text.pxPerPt`), bold, italic, alignment — in the
// secondary colour (else the primary, else black); past the profile's layer limit, nothing is written: its message.
import {
  inkColour,
  makeRich,
  makeText,
  richOfLines,
  type Pt,
  type RunStyle,
  type TextFont,
  type TextLayer,
} from '@slopesque/draw';
import type { PointerTool, ToolContext } from './types';

export interface TextOptions {
  font: TextFont;
  /** Points; null: the profile's first size (`text.size`). */
  size: number | null;
  bold: boolean;
  italic: boolean;
  align: TextLayer['align'];
}

/** A press moved this far (screen px) draws a box. */
export const DRAG_BOX = 6;
const BOLD = 700;
const REGULAR = 400;
/** A plain text's line height (layers.ts `makeText`), the room of one line in a box. */
const LINE = 1.16 * 1.13;

/** The tool's size in points. */
export const pointsOfOptions = (o: TextOptions, ctx: Pick<ToolContext<TextOptions>, 'profile'>) =>
  o.size ?? ctx.profile.text.size;

/** The box from `a` to `b`, never smaller than one line of `size` px (as tall) and one em (as wide). */
function boxOf(a: Pt, b: Pt, size: number) {
  const w = Math.max(Math.abs(b.x - a.x), size);
  const h = Math.max(Math.abs(b.y - a.y), size * LINE);
  return { x: Math.min(a.x, b.x) + w / 2, y: Math.min(a.y, b.y) + h / 2, w, h };
}

/** The box's outline, as the preview draws it. */
const outline = (r: { x: number; y: number; w: number; h: number }) =>
  `M${r.x - r.w / 2} ${r.y - r.h / 2}h${r.w}v${r.h}h${-r.w}Z`;

export function textSession(ctx: ToolContext<TextOptions>): PointerTool {
  let press: { p: Pt; screen: Pt } | null = null;
  let dragged = false;
  const at = (e: { p: Pt; ctrl: boolean }) => {
    const p = ctx.snap(e.p, e.ctrl);
    return { x: p.x, y: p.y };
  };
  const stop = () => {
    press = null;
    dragged = false;
    ctx.preview(null);
  };
  const style = () => {
    const o = ctx.options();
    const pt = pointsOfOptions(o, ctx);
    return { o, pt, px: pt * ctx.profile.text.pxPerPt };
  };
  return {
    down(e) {
      press = { p: at(e), screen: e.screen };
      dragged = false;
    },
    move(e) {
      if (!press) return;
      dragged ||= Math.hypot(e.screen.x - press.screen.x, e.screen.y - press.screen.y) >= DRAG_BOX;
      if (dragged) ctx.preview({ marks: [{ d: outline(boxOf(press.p, at(e), style().px)), fill: false }] });
    },
    up(e) {
      const from = press;
      const drew = dragged;
      stop();
      const { o, pt, px } = style();
      const doc = ctx.doc();
      const rich = drew && ctx.writesRich();
      if (ctx.refuseFull(rich ? 'rich' : 'text')) return;
      const weight = o.bold ? BOLD : REGULAR;
      const s = { text: '', font: o.font, size: px, weight, italic: o.italic, align: o.align };
      if (!drew || !from) return ctx.write(makeText(doc, s, { x: e.p.x, y: e.p.y }));
      const box = boxOf(from.p, at(e), px);
      if (!rich) return ctx.write(makeText(doc, s, { x: box.x, y: box.y }, { w: box.w, h: box.h }));
      const run: RunStyle = {
        font: o.font,
        size: pt,
        colour: inkColour(doc.palette, 'secondary').slice(0, 7),
        bold: o.bold,
        italic: o.italic,
      };
      const text = richOfLines([{ text: '', style: run, align: o.align, leading: null }]);
      ctx.writeRich(makeRich(doc, { w: box.w, h: box.h, doc: text, valign: 'top' }, { x: box.x, y: box.y }), run);
    },
    cancel: stop,
  };
}
