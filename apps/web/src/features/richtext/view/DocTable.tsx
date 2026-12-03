// A table of a Texte riche document rendered by React (openspec: add-richtext-app, « Tableaux »): its rows of cells
// (`th` for a header cell; their spans, their alignment on both axes), each cell's lines or its media (small); in the
// library's horizontal ScrollArea, so a table wider than the page scrolls sideways in its frame — never the page.
import type { DocTable as Table } from '@slopesque/shared';
import { cls, ScrollArea } from '../../../design';
import { Figure, type Pictures } from './DocFigure';
import { DocInlines, type DocContext } from './DocInline';

/** Each cell's media index (the image viewer's), from `first`, in the document's order. */
function indexes(t: Table, first: number) {
  let n = first;
  return t.content.map(r => r.content.map(c => (c.content[0]?.type === 'media' ? n++ : -1)));
}

export function DocTable({ t, first, pictures, c }: { t: Table; first: number; pictures: Pictures; c: DocContext }) {
  const at = indexes(t, first);
  return (
    <ScrollArea orientation="horizontal" className="rt-table-frame">
      <table className="rt-table">
        <tbody>
          {t.content.map((row, r) => (
            <tr key={r}>
              {row.content.map((cell, k) => {
                const Tag = cell.type === 'tableHeader' ? 'th' : 'td';
                return (
                  <Tag
                    key={k}
                    colSpan={cell.attrs.colspan > 1 ? cell.attrs.colspan : undefined}
                    rowSpan={cell.attrs.rowspan > 1 ? cell.attrs.rowspan : undefined}
                    className={cls(
                      cell.attrs.align && `align-${cell.attrs.align}`,
                      cell.attrs.valign && `valign-${cell.attrs.valign}`,
                    )}
                  >
                    {cell.content.map((x, i) =>
                      x.type === 'media' ? (
                        <Figure key={i} a={x.attrs} index={at[r]![k]!} pictures={pictures} c={c} />
                      ) : (
                        <p key={i} className="rt-p">
                          <DocInlines content={x.content} c={c} />
                        </p>
                      ),
                    )}
                  </Tag>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollArea>
  );
}
