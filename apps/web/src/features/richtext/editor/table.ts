// The editor's tables (openspec: add-richtext-app, « Tableaux », design decision 11): Tiptap's table (MIT), its cells
// holding lines of text or one media, at the document's root only (its own group), no column resized by hand; its view
// is React's (TableView.tsx: the frame scrolling sideways, its bar, the « + » bands). The helpers on a table are in
// table-ops.ts (this file holds TableView, which holds them: no cycle).
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { cellAlignAttrs } from './align';
import { TableView } from './TableView';

const CELL = '(paragraph+ | media)';

export const tableExtensions = [
  Table.extend({
    group: 'rtTable',
    addNodeView: () => ReactNodeViewRenderer(TableView, { contentDOMElementTag: 'tbody' }),
  }).configure({ resizable: false, HTMLAttributes: { class: 'rt-table' } }),
  TableRow,
  TableHeader.extend({
    content: CELL,
    addAttributes() {
      return { ...this.parent?.(), ...cellAlignAttrs };
    },
  }),
  TableCell.extend({
    content: CELL,
    addAttributes() {
      return { ...this.parent?.(), ...cellAlignAttrs };
    },
  }),
];
