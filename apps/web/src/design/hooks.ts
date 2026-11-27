// Behaviours shared by the windows, menus and popovers of the library.
import { useEffect, useState, type DragEvent, type RefObject } from 'react';

/** Calls `onClose` on Escape, unless a window above already handled it (the event is then marked as handled: the
 *  drawer or the panel behind stays open). */
export function useEscape(onClose: () => void, on = true) {
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose, on]);
}

/** Escape (as useEscape) and a pointer down outside `ref` (which holds the trigger too) call `onClose`. */
export function useDismiss(ref: RefObject<Element | null>, onClose: () => void, on = true) {
  useEscape(onClose, on);
  useEffect(() => {
    if (!on) return;
    const down = (e: PointerEvent) => {
      if (ref.current && !e.composedPath().includes(ref.current)) onClose();
    };
    addEventListener('pointerdown', down);
    return () => removeEventListener('pointerdown', down);
  }, [ref, onClose, on]);
}

/** Whether a drag carries files (and not text or a link). */
export const dragHasFiles = (types: readonly string[]) => types.includes('Files');

/** The first file of `files` that `accept` takes (an image by default), or undefined. */
export function pickDropped(files: readonly File[], accept: (f: File) => boolean = isImage): File | undefined {
  return files.find(accept);
}
export const isImage = (f: File) => f.type.startsWith('image/');

export interface FileDropOptions {
  onFile: (file: File) => void;
  /** Which file is taken: an image by default. */
  accept?: (file: File) => boolean;
  /** Off: the drag is ignored (the browser's own behaviour). */
  enabled?: boolean;
  /** Stop the drag events here: an outer drop zone does not see them. */
  contain?: boolean;
}

/** A file dragged over an element and dropped on it: spread `bind` on the element, show a hint while `over`. */
export function useFileDrop({ onFile, accept, enabled = true, contain }: FileDropOptions) {
  const [over, setOver] = useState(false);
  const handle = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (contain) e.stopPropagation();
  };
  const bind = {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!enabled || !dragHasFiles(e.dataTransfer.types)) return;
      handle(e);
      e.dataTransfer.dropEffect = 'copy';
      setOver(true);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!enabled || !dragHasFiles(e.dataTransfer.types)) return;
      handle(e);
      setOver(false);
      const file = pickDropped([...e.dataTransfer.files], accept);
      if (file) onFile(file);
    },
  };
  return { over: over && enabled, bind };
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/** The controls inside `root` that Tab reaches, in document order (those under a `hidden` element left out). */
export const focusables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(e => !e.closest('[hidden], [inert]'));
