// The studio's keys (openspec add-book-app, book-app « Atelier », « Barre du livre »; spec F-059g, F-059h): PageUp /
// PageDown change the page (not from a field), Ctrl+S asks for a version (a book that can be changed), Ctrl+Entrée —
// or Tab with the focus on the page itself — shows the book.
import { useEffect } from 'react';
import { togglesPreview } from '../preview';
import type { Live } from './session/live';
import { step } from './session/pages';

/** What takes Tab for itself: a control, a field, a text, anything with a role. */
const CONTROL = 'button, a[href], input, textarea, select, [contenteditable="true"], [contenteditable=""], [role]';

/** Whether the focus is on the page itself (the editor's drawing, not one of its controls): Tab there shows the book. */
function onThePage(target: Element): boolean {
  const pane = target.closest('.mph-editor-pane');
  for (let el: Element | null = target; el && el !== pane; el = el.parentElement) if (el.matches(CONTROL)) return false;
  return pane !== null;
}

/** Whether the key comes from a place that types (a field, a text being written). */
const typing = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement &&
  (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));

export function useStudioKeys(live: Live, writable: boolean, onPreview: (pageId: string) => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (writable) live.s.getState().set({ versions: 'save' });
      } else if (togglesPreview(e, e.target instanceof Element && onThePage(e.target))) {
        e.preventDefault();
        onPreview(live.s.getState().current);
      } else if ((e.key === 'PageUp' || e.key === 'PageDown') && !typing(e)) {
        e.preventDefault();
        step(live, e.key === 'PageUp' ? -1 : 1);
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [live, writable, onPreview]);
}
