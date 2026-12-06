// The editor's clipboard, paste and drop (openspec add-draw-app, « Importer, coller, déposer »; add-draw-motion,
// « Calques : copier et coller »; the profile's `imports`). Ctrl+C and Ctrl+V while the editor has the focus — not in a
// field, not while a text is being written, no text chosen on the page —: the copy keeps the chosen layers and writes
// their marker (layers/clipboard.ts); the paste pastes the layers copied last while the clipboard still holds their
// marker, else takes the clipboard's image file (not when it holds text too: a spreadsheet's cells). With no text
// chosen the browser sends these events to the page's body, not to the focused element: they are read on the document,
// the editor's when their target is in it or, sent to the body, when its focus is. A file dropped anywhere on the
// editor: each image one.
import { useEffect, useEffectEvent, type RefObject } from 'react';
import { pastedFile } from '../../../../lib/image-file';
import { editorOwnsKey } from '../keys';
import { copyEvent, holdsCopy, pasteCopied } from '../layers/clipboard';
import { useEditorStore } from '../store/context';
import type { EditorMessage } from '../types';
import { importFiles } from './imports';

/** A field being typed in: its paste is its own (a colour's code, a layer's name, a text written on the canvas). */
const typing = (t: Element) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, [contenteditable]') !== null);

/** The element of the editor `root` a clipboard event is for: its target in the editor, or — sent to the page's body
 *  (no text chosen) — the editor's focused element; null: not the editor's. */
export function clipboardTarget(root: HTMLElement | null, e: Event): Element | null {
  if (!root) return null;
  const t = e.target;
  if (t instanceof Node && root.contains(t)) return t instanceof Element ? t : t.parentElement;
  const doc = root.ownerDocument;
  const active = doc.activeElement;
  const page = t === doc || t === doc.body || t === doc.documentElement;
  return page && active && root.contains(active) ? active : null;
}

export function useImports(root: RefObject<HTMLElement | null>, say: (m: EditorMessage) => void) {
  const store = useEditorStore();
  const { paste, drop } = store.getState().profile.imports;
  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    const at = clipboardTarget(root.current, e);
    if (!at || e.defaultPrevented || typing(at) || store.getState().engine?.editing()) return;
    const data = e.clipboardData;
    if (!data) return;
    if (holdsCopy(store, data)) {
      e.preventDefault();
      return void pasteCopied(store);
    }
    if (!paste) return;
    const file = pastedFile(data);
    if (!file) return;
    e.preventDefault();
    void importFiles(store, [file], say);
  });
  const onCopy = useEffectEvent((e: ClipboardEvent) => {
    const at = clipboardTarget(root.current, e);
    const text = !(root.current?.ownerDocument.getSelection()?.isCollapsed ?? true);
    const writing = store.getState().engine?.editing() ?? false;
    if (at && !text && editorOwnsKey({ target: at, defaultPrevented: e.defaultPrevented }, writing))
      copyEvent(store, e);
  });
  useEffect(() => {
    const doc = root.current?.ownerDocument;
    if (!doc) return;
    const pasted = (e: ClipboardEvent) => onPaste(e);
    const copied = (e: ClipboardEvent) => onCopy(e);
    doc.addEventListener('paste', pasted);
    doc.addEventListener('copy', copied);
    return () => {
      doc.removeEventListener('paste', pasted);
      doc.removeEventListener('copy', copied);
    };
  }, [root]);
  return { drop, onFiles: (files: File[]) => void importFiles(store, files, say) };
}
