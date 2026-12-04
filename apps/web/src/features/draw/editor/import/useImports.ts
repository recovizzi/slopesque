// The editor's paste and drop (openspec add-draw-app, « Importer, coller, déposer »; the profile's `imports`): Ctrl+V
// while the editor has the focus — not in a field, not while a text is being written — takes the clipboard's image
// file (not when it holds text too: a spreadsheet's cells); a file dropped anywhere on the editor, each image one.
import type { ClipboardEvent } from 'react';
import { pastedFile } from '../../../../lib/image-file';
import { useEditorStore } from '../store/context';
import type { EditorMessage } from '../types';
import { importFiles } from './imports';

/** A field being typed in: its paste is its own (a colour's code, a layer's name, a text written on the canvas). */
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, [contenteditable]') !== null);

export function useImports(say: (m: EditorMessage) => void) {
  const store = useEditorStore();
  const { paste, drop } = store.getState().profile.imports;
  return {
    drop,
    onPaste: (e: ClipboardEvent<HTMLElement>) => {
      const s = store.getState();
      if (!paste || typing(e.target) || s.engine?.editing()) return;
      const file = pastedFile(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      void importFiles(store, [file], say);
    },
    onFiles: (files: File[]) => void importFiles(store, files, say),
  };
}
