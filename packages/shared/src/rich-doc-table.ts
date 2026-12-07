// A Texte riche table's grid (openspec: add-richtext-app, design decision 11), as prosemirror-tables builds it
// (TableMap): each cell set at the first free place of its row, over `rowspan` × `colspan`. Whole when no cell
// overlaps another or reaches past the last row, and every row is as wide as the others; 8 columns and 40 rows at most.
// Pure (rich-doc-table.test.ts).
import { RICH_DOC_LIMITS, type DocTable } from './rich-doc.js';

const L = RICH_DOC_LIMITS;
export const TABLE_MALFORMED = 'Ce tableau est mal formé.';
export const TABLE_TOO_BIG = `${L.tableCols} colonnes et ${L.tableRows} lignes au plus dans un tableau.`;
export const TOO_MANY_TABLES = `${L.tables} tableaux au plus dans un document.`;

/** The table's width in columns, or why its grid is refused. */
export function tableGrid(t: DocTable): { cols: number } | { error: string } {
  const rows = t.content.length;
  if (rows > L.tableRows) return { error: TABLE_TOO_BIG };
  const taken: boolean[][] = t.content.map(() => []);
  for (let r = 0; r < rows; r++) {
    let col = 0;
    for (const cell of t.content[r]!.content) {
      while (taken[r]![col]) col++;
      const { colspan, rowspan } = cell.attrs;
      if (r + rowspan > rows) return { error: TABLE_MALFORMED };
      if (col + colspan > L.tableCols) return { error: TABLE_TOO_BIG };
      for (let dr = 0; dr < rowspan; dr++)
        for (let dc = 0; dc < colspan; dc++) {
          if (taken[r + dr]![col + dc]) return { error: TABLE_MALFORMED };
          taken[r + dr]![col + dc] = true;
        }
      col += colspan;
    }
  }
  const cols = taken[0]!.length;
  for (const row of taken) if (row.length !== cols || row.some(x => !x)) return { error: TABLE_MALFORMED };
  return { cols };
}
