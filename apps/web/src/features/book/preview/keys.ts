// The keys of « Voir le livre » (spec F-101, TS-LEC-19): Ctrl+Entrée (⌘+Entrée) everywhere opens and closes it; Tab
// only when the focus is on the page (the book's canvas, the editor's page) — never in a field, on a button, in a text —,
// so that Tab still moves between the controls.

/** The key event toggles the preview (`onPage`: the focus is on the page or the book). */
export function togglesPreview(
  e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
  onPage: boolean,
): boolean {
  if (e.key === 'Enter') return (e.ctrlKey || e.metaKey) && !e.altKey;
  return e.key === 'Tab' && onPage && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
}
