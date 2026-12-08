// A table in the editor (openspec: add-richtext-app, « Tableaux », design decision 11): its frame is the library's
// horizontal ScrollArea (a table wider than the page scrolls sideways in it, never the page), its rows ProseMirror's
// (the `tbody` is the node view's content). While the caret is in it: its bar (TableBar) above it on the right, and the
// two « + » bands — a column at the right end, a row at the bottom —, detached, dashed, rounded.
import { NodeViewContent, NodeViewWrapper, useEditorState, type ReactNodeViewProps } from '@tiptap/react';
import { TableMap } from '@tiptap/pm/tables';
import { RICH_DOC_LIMITS } from '@slopesque/shared';
import { cls, Icon, Pressable, ScrollArea } from '../../../design';
import { FOLD_BELOW, useShort } from '../useShort';
import { inCell, keep } from './table-ops';
import { TableBar } from './TableBar';

export function TableView({ node, editor, getPos }: ReactNodeViewProps) {
  const inside = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const pos = getPos();
      if (typeof pos !== 'number') return false;
      const { from, to } = e.state.selection;
      return from > pos && to < pos + node.nodeSize;
    },
  });
  const [narrow, measure] = useShort(FOLD_BELOW, 'width');
  const map = TableMap.get(node);
  const full = { col: map.width >= RICH_DOC_LIMITS.tableCols, row: map.height >= RICH_DOC_LIMITS.tableRows };
  const add = (where: 'col' | 'row') => {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    inCell(
      editor,
      pos,
      map => map.map[where === 'col' ? map.width - 1 : map.map.length - 1]!,
      e => void (where === 'col' ? e.chain().focus().addColumnAfter().run() : e.chain().focus().addRowAfter().run()),
    );
  };
  return (
    <NodeViewWrapper className={cls('rt-table-block', inside && 'is-active')}>
      {inside && <TableBar editor={editor} narrow={narrow} full={full} />}
      <div className="rt-table-line" ref={measure}>
        <ScrollArea orientation="horizontal" className="rt-table-frame">
          <NodeViewContent<'table'> as="table" className="rt-table" />
        </ScrollArea>
        {inside && !full.col && (
          <Pressable
            className="rt-table-add is-col"
            aria-label="Ajouter une colonne à droite"
            data-tip="Ajouter une colonne à droite"
            contentEditable={false}
            onMouseDown={keep}
            onClick={() => add('col')}
          >
            <Icon name="plus" />
          </Pressable>
        )}
      </div>
      {inside && !full.row && (
        <Pressable
          className="rt-table-add is-row"
          aria-label="Ajouter une ligne en bas"
          data-tip="Ajouter une ligne en bas · ou Tab dans la dernière cellule"
          contentEditable={false}
          onMouseDown={keep}
          onClick={() => add('row')}
        >
          <Icon name="plus" />
        </Pressable>
      )}
    </NodeViewWrapper>
  );
}
