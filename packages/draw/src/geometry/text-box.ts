// A text box's layout (a text layer with a `box`, spec draw-app « Texte et polices »): its lines wrapped at the box's
// width as Fabric's Textbox wraps them — the words split at a space or a tab, a line broken before the word that would
// pass the width, the one space at a break dropped, a word wider than the box left whole —, and the scale every size of
// the text takes for it to hold in the box: the largest, in hundredths (5 % at least), at which its lines hold in the
// box's height and its longest word in its width. Widths and heights are the editor's measure's (a run measured as a
// text of that run alone, n lines as a text of n lines), so the layout is the one painted; without a measure, the
// model's estimate; and where its lines start in the box (its `valign`: the room left under them, none, half or all of
// it above). A point text (no box) is its lines as written, at scale 1, and an empty box holds at scale 1 (nothing to
// hold yet). Pure, memoised by layer and measure.
import type { TextLayer, VAlign } from '../types.js';
import { estimateText, type TextMeasure } from './bounds.js';

/** The fitting's steps: hundredths, down to 5 %. */
export const BOX_FIT = { min: 0.05, steps: 100 } as const;
/** A rounding of the layout, never an overflow (px). */
const SLACK = 0.5;

export interface TextLayout {
  /** The lines drawn, each a slice of the text (a wrap drops the one space it breaks at). */
  lines: string[];
  /** Every size of the text multiplied by it (≤ 1): 1 when the text holds as it is. */
  scale: number;
  /** Where its first line starts under the box's top (px): the room left, none, half or all of it (`valign`). */
  top: number;
}

const ROOM: Record<VAlign, number> = { top: 0, center: 0.5, bottom: 1 };

/** A text's lines as written (its breaks). */
export const writtenLines = (text: string): string[] => text.split(/\r?\n/);

const WORD_GAP = /[ \t\r]/g;

/** The pieces of one written line wrapped at `max` px (`width`: a run's width), each a slice of it. */
export function wrapLine(line: string, max: number, width: (run: string) => number): string[] {
  const starts = [0];
  for (const m of line.matchAll(WORD_GAP)) starts.push(m.index + 1);
  const ends = [...starts.slice(1).map(s => s - 1), line.length];
  const out: string[] = [];
  let from = 0;
  for (let i = 1; i < starts.length; i++) {
    if (width(line.slice(from, ends[i])) <= max) continue;
    out.push(line.slice(from, ends[i - 1]));
    from = starts[i];
  }
  out.push(line.slice(from));
  return out;
}

const memo = new WeakMap<TextLayer, Map<TextMeasure, TextLayout>>();

/** The text's layout: its lines and the scale of its sizes (see the head comment). */
export function layoutText(l: TextLayer, measure: TextMeasure = estimateText): TextLayout {
  const box = l.box;
  if (!box) return { lines: writtenLines(l.text), scale: 1, top: 0 };
  const known = memo.get(l)?.get(measure);
  if (known) return known;
  const point = { ...l, box: null };
  // a run's width at the text's own size (a measure is linear in the size: at scale k, k times it)
  const widths = new Map<string, number>();
  const width = (run: string) => {
    let w = widths.get(run);
    if (w === undefined) widths.set(run, (w = measure({ ...point, text: run }).w));
    return w;
  };
  const written = writtenLines(l.text);
  const longest = Math.max(0, ...written.flatMap(s => s.split(WORD_GAP)).map(width));
  const wrapped = (k: number) => written.flatMap(s => wrapLine(s, box.w / k, width));
  const height = (n: number, k: number) => measure({ ...point, size: l.size * k, text: '\n'.repeat(n - 1) }).h;
  const holds = (k: number) => longest * k <= box.w + SLACK && height(wrapped(k).length, k) <= box.h + SLACK;
  const { steps } = BOX_FIT;
  let found: number = steps;
  if (l.text && !holds(1)) {
    let lo = Math.round(BOX_FIT.min * steps);
    let hi: number = steps;
    if (holds(lo / steps))
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (holds(mid / steps)) lo = mid;
        else hi = mid;
      }
    found = lo;
  }
  const scale = found / steps;
  const lines = wrapped(scale);
  const top = Math.max(0, box.h - height(lines.length, scale)) * ROOM[box.valign];
  const out = { lines, scale, top };
  const byMeasure = memo.get(l) ?? new Map<TextMeasure, TextLayout>();
  byMeasure.set(measure, out);
  memo.set(l, byMeasure);
  return out;
}
