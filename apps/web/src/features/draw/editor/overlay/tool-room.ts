// How many buttons the tool column has room for above the bottom row (the colours) in the editor `el`, its padding,
// border and the gaps between its buttons counted (the library's rule for a column that wraps, `toolbarRows`): in a
// low editor (a book's page in a low panel) the column keeps « ⋯ » in reach, its last main tools moved into it
// (ToolColumn). Null: nothing measured (no layout: a test), every tool shown.
import { toolbarRows } from '../../../../design';
import type { ToolDef } from '../tools/types';

export function toolRoom(el: HTMLElement): number | null {
  const column = el.querySelector('.draw-tools'),
    button = column?.querySelector('button');
  const item = button?.getBoundingClientRect().height ?? 0;
  const shown = [...el.querySelectorAll('.draw-bottom > *')]
    .map(b => b.getBoundingClientRect())
    .filter(r => r.height > 0);
  const bottom = Math.min(...shown.map(r => r.top)); // a part not shown (no options for the tool) has no box
  if (!column || !item || !Number.isFinite(bottom)) return null;
  const css = getComputedStyle(column),
    px = (v: string) => parseFloat(v) || 0;
  const gap = px(css.rowGap); // between two buttons
  const chrome = px(css.paddingTop) + px(css.paddingBottom) + px(css.borderTopWidth) + px(css.borderBottomWidth);
  const space = item / 4; // kept above the colours
  const room = bottom - column.getBoundingClientRect().top - space;
  return toolbarRows({ room, item, gap, chrome, count: Infinity }); // no cap: `fold` fits the tools to it
}

/** The main tools shown in a column of `room` buttons (« ⋯ » one of them), the active one kept; the others folded. */
export function fold(
  main: readonly ToolDef[],
  active: string,
  room: number | null,
): { shown: readonly ToolDef[]; folded: readonly ToolDef[] } {
  if (room === null || main.length + 1 <= room) return { shown: main, folded: [] };
  const keep = Math.max(1, room - 1);
  const shown = main.slice(0, keep);
  const at = main.findIndex(t => t.id === active);
  if (at >= keep) shown[keep - 1] = main[at];
  return { shown, folded: main.filter(t => !shown.includes(t)) };
}
