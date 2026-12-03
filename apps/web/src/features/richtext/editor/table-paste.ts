// A table pasted (a spreadsheet, a web page) within the limits (openspec: add-richtext-app, « Tableaux »): cut to 8
// columns and 40 rows (a cell reaching past them shortened; prosemirror-tables' fixTables then makes the grid whole),
// the tables past 5 in the document dropped; what was cut is said. Pure, on the editor's JSON (table-paste.test.ts).
import { RICH_DOC_LIMITS, TOO_MANY_TABLES } from '@slopesque/shared';
import type { PmNode } from '../convert';

const L = RICH_DOC_LIMITS;
export const TABLE_CROPPED = `Tableau coupé à ${L.tableCols} colonnes et ${L.tableRows} lignes.`;

const num = (v: unknown) => (typeof v === 'number' && v > 0 ? v : 1);

/** A table cut to the limits, and whether anything was cut. */
export function cropTable(t: PmNode): { table: PmNode; cropped: boolean } {
  let cropped = false;
  const rows = t.content ?? [];
  if (rows.length > L.tableRows) cropped = true;
  const kept = rows.slice(0, L.tableRows);
  const content = kept.map((row, r) => {
    let width = 0;
    const cells: PmNode[] = [];
    for (const cell of row.content ?? []) {
      if (width >= L.tableCols) {
        cropped = true;
        break;
      }
      const colspan = Math.min(num(cell.attrs?.colspan), L.tableCols - width);
      const rowspan = Math.min(num(cell.attrs?.rowspan), kept.length - r);
      if (colspan !== num(cell.attrs?.colspan) || rowspan !== num(cell.attrs?.rowspan)) cropped = true;
      width += colspan;
      cells.push({ ...cell, attrs: { ...cell.attrs, colspan, rowspan, colwidth: null } });
    }
    return { ...row, content: cells };
  });
  return { table: { ...t, content: content.filter(r => r.content?.length) }, cropped };
}

/** The pasted nodes with their tables within the limits (`room`: how many more tables the document takes), and what
 *  to say (null: nothing was cut). */
export function cropPasted(nodes: PmNode[], room: number): { nodes: PmNode[]; note: string | null } {
  let cropped = false,
    dropped = false,
    left = room;
  const out: PmNode[] = [];
  for (const n of nodes) {
    if (n.type !== 'table') {
      out.push(n);
      continue;
    }
    if (left <= 0) {
      dropped = true;
      continue;
    }
    left--;
    const c = cropTable(n);
    cropped ||= c.cropped;
    out.push(c.table);
  }
  return { nodes: out, note: dropped ? TOO_MANY_TABLES : cropped ? TABLE_CROPPED : null };
}
