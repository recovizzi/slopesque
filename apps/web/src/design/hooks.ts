// Behaviours shared by the windows, menus and popovers of the library.
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from 'react';
import { copyText } from '../lib/clipboard';

// The Escape rule of every layered piece (Modal, Popover and Menu, Floating, Lightbox…): one listener on the document —
// before the shell's, on `window`, which closes the panel — gives the key to the piece opened last, and only to it: the
// key is then marked as handled (preventDefault), which the shell and the listeners behind check.
const escapes: { current: () => void }[] = [];
const onEscapeKey = (e: KeyboardEvent) => {
  const top = escapes[escapes.length - 1];
  if (e.key !== 'Escape' || e.defaultPrevented || !top) return;
  e.preventDefault();
  top.current();
};

/** Whether a piece that closes on Escape (useEscape) is open: a layer under it that reads the key before it (in the
 *  capture phase, to come before a part that would take it) leaves the key to it. */
export const escapeTaken = () => escapes.length > 0;

/** Calls `onClose` on Escape while `on`, when it is the piece opened last of those that listen (and no listener of
 *  the document handled the key before): the one below, the drawer or the panel behind stay open. */
export function useEscape(onClose: () => void, on = true) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!on) return;
    const mine = { current: () => close() };
    if (!escapes.length) document.addEventListener('keydown', onEscapeKey);
    escapes.push(mine);
    return () => {
      escapes.splice(escapes.indexOf(mine), 1);
      if (!escapes.length) document.removeEventListener('keydown', onEscapeKey);
    };
  }, [on]);
}

/** Escape (as useEscape) and a pointer down outside `ref` (which holds the trigger too) call `onClose`. */
export function useDismiss(ref: RefObject<Element | null>, onClose: () => void, on = true) {
  const close = useEffectEvent(onClose);
  useEscape(onClose, on);
  useEffect(() => {
    if (!on) return;
    const down = (e: PointerEvent) => {
      if (ref.current && !e.composedPath().includes(ref.current)) close();
    };
    addEventListener('pointerdown', down);
    return () => removeEventListener('pointerdown', down);
  }, [ref, on]);
}

/** Whether a media query matches (`(prefers-reduced-motion: reduce)`), followed as it changes; false without
 *  matchMedia (on the server, in a test without its stub). */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      if (typeof matchMedia !== 'function') return () => {};
      const m = matchMedia(query);
      m.addEventListener?.('change', changed);
      return () => m.removeEventListener?.('change', changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => typeof matchMedia === 'function' && matchMedia(query).matches,
    () => false,
  );
}

/** Whether `el` is in full screen — without `el`, whether anything is: the whole panel's (its document) —, and its
 *  toggle (out of full screen if anything is, else `el`, or the document, into it). A refusal (no gesture of the
 *  player's, a browser that does not allow it) leaves things as they are. */
export function useFullscreen(el?: RefObject<HTMLElement | null>): [boolean, () => void] {
  const shown = useCallback(
    () =>
      typeof document !== 'undefined' &&
      document.fullscreenElement !== null &&
      (!el || document.fullscreenElement === el.current),
    [el],
  );
  const [on, setOn] = useState(shown);
  useEffect(() => {
    const changed = () => setOn(shown());
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, [shown]);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    else void (el ? el.current : document.documentElement)?.requestFullscreen?.().catch(() => {});
  }, [el]);
  return [on, toggle];
}

/** Copying a text with its answer shown for a moment: `copy(text)` sets `state` to `'ok'` (or `'fail'` when the
 *  clipboard refuses), then back to `''` after `ms`; the timer is cancelled when the piece goes. */
export function useCopy(ms = 1600) {
  const [state, setState] = useState<'' | 'ok' | 'fail'>('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(timer.current);
    };
  }, []);
  const copy = async (text: string) => {
    const ok = await copyText(text);
    if (gone.current) return;
    setState(ok ? 'ok' : 'fail');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(''), ms);
  };
  return { state, copy };
}

/** Whether a drag carries files (and not text or a link). */
export const dragHasFiles = (types: readonly string[]) => types.includes('Files');

/** Whether a drag carries a file `acceptType` takes, by the types it tells (a file's name is known only at the drop):
 *  a file of an unknown type might be one, and a drag that tells nothing of its files might carry one. */
export function dragTakes(items: readonly { kind: string; type: string }[], acceptType: (type: string) => boolean) {
  const files = items.filter(i => i.kind === 'file');
  return !files.length || files.some(i => !i.type || acceptType(i.type));
}

/** The first file of `files` that `accept` takes (an image by default), or undefined. */
export function pickDropped(files: readonly File[], accept: (f: File) => boolean = isImage): File | undefined {
  return files.find(accept);
}
export const isImage = (f: File) => f.type.startsWith('image/');
export const isImageType = (type: string) => type.startsWith('image/');
const anyType = () => true;
/** The drags and drops a zone has taken: a zone around it leaves them alone. */
const taken = new WeakSet<Event>();
/** The drops a zone cancelled without taking them (none of their files is its): a zone around it may take them. */
const refused = new WeakSet<Event>();

export interface FileDropOptions {
  /** The first file taken. */
  onFile?: (file: File) => void;
  /** Every file taken, in their order (several dropped at once). */
  onFiles?: (files: File[]) => void;
  /** Which file is taken: an image by default. */
  accept?: (file: File) => boolean;
  /** Which dragged file the zone takes the drag for (its hint shown), by the type the drag tells: an image's when
   *  `accept` is the default, else any. A drag it refuses goes on to an outer zone. */
  acceptType?: (type: string) => boolean;
  /** Off: the drag is ignored (the browser's own behaviour). */
  enabled?: boolean;
  /** Stop the drag events here: an outer drop zone does not see them. */
  contain?: boolean;
}

/** A file dragged over an element and dropped on it: spread `bind` on the element, show a hint while `over`. A drag
 *  of files the zone doesn't take is refused (no hint, the drop not allowed) unless an outer zone takes it. */
export function useFileDrop(o: FileDropOptions) {
  const { onFile, onFiles, accept = isImage, enabled = true, contain } = o;
  const acceptType = o.acceptType ?? (o.accept ? anyType : isImageType);
  const [over, setOver] = useState(false);
  const bind = {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!enabled || !dragHasFiles(e.dataTransfer.types)) return;
      // cancelled even when refused: a file dropped where no zone takes it is never opened by the browser
      e.preventDefault();
      if (!dragTakes([...(e.dataTransfer.items ?? [])], acceptType)) {
        // refused here: a zone around it that takes it sets its own effect after this one
        if (!taken.has(e.nativeEvent)) e.dataTransfer.dropEffect = 'none';
        return setOver(false);
      }
      taken.add(e.nativeEvent);
      if (contain) e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      setOver(true);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      if (!enabled || !dragHasFiles(e.dataTransfer.types)) return;
      setOver(false);
      const drop = e.nativeEvent;
      // taken inside: by a zone, or by a part that takes its own drops (a text being written, its pictures in it)
      if (taken.has(drop) || (e.defaultPrevented && !refused.has(drop))) return;
      e.preventDefault();
      const files = [...e.dataTransfer.files];
      const file = pickDropped(files, accept);
      if (!file) return void refused.add(drop);
      taken.add(drop);
      if (contain) e.stopPropagation();
      onFile?.(file);
      onFiles?.(files.filter(accept));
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

/** Tab past the last control comes back to the first, Shift+Tab before the first goes to the last. */
function trapTab(e: ReactKeyboardEvent<HTMLElement>) {
  const box = e.currentTarget;
  // React events cross portals: a window opened from this one (in <body>) keeps its own Tab
  if (e.key !== 'Tab' || !box.contains(e.target as Node)) return;
  const all = focusables(box),
    at = document.activeElement;
  if (!all.length) {
    e.preventDefault();
    box.focus();
  } else if (e.shiftKey && (at === all[0] || at === box)) {
    e.preventDefault();
    all.at(-1)!.focus();
  } else if (!e.shiftKey && at === all.at(-1)) {
    e.preventDefault();
    all[0].focus();
  }
}

/** A window's focus (openspec ui-library, « Accessibilité des composants »; Modal, Lightbox): on opening, `first(box)`
 *  takes it (a control already focused inside by `autoFocus` keeps it); Tab and Shift+Tab go round inside the box; on
 *  closing, the focus goes back to what had it before (its trigger), unless it has moved elsewhere meanwhile. Its two values
 *  go on the box: `ref` and `onKeyDown`; `first` must be stable (a function of the module). */
export function useFocusTrap(first: (box: HTMLElement) => HTMLElement) {
  const box = useRef<HTMLElement | null>(null);
  // what had the focus when it opened: read at the first render, before an `autoFocus` inside takes it
  const [trigger] = useState(() => (typeof document === 'undefined' ? null : document.activeElement));
  useLayoutEffect(() => {
    const el = box.current!;
    if (!el.contains(document.activeElement)) first(el).focus();
    return () => {
      const now = document.activeElement;
      const lost = !now || now === document.body || el.contains(now);
      if (lost && trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [trigger, first]);
  const hold = (node: HTMLElement | null) => {
    box.current = node;
  };
  return [hold, trapTab] as const;
}

/** A row of buttons that doesn't hold them side by side at their natural width takes `.is-stacked` (openspec
 *  add-stickers-app, « Boutons d'une fenêtre empilés à l'étroit »): measured as a row (its class taken off for the
 *  measure), again whenever its width changes. On the row's ref (ModalButtons). */
export function useStackedRow(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    let width = -1;
    const fit = () => {
      const now = row.clientWidth;
      if (now === width) return; // its height changed (stacked or not): nothing to measure again
      width = now;
      row.classList.remove('is-stacked');
      const kids = [...row.children].filter((k): k is HTMLElement => k instanceof HTMLElement && !k.hidden);
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const need = kids.reduce((n, k) => n + k.getBoundingClientRect().width, 0) + gap * Math.max(0, kids.length - 1);
      row.classList.toggle('is-stacked', need > now + 0.5);
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(fit);
    watch.observe(row);
    return () => watch.disconnect();
  }, [ref]);
}

/** A state that holds for one moment only (`key`: a turn, a trick, a deal…): back to `initial` as soon as the key
 *  changes, and when it comes back (a key seen again starts afresh). */
export function useKeyed<T>(key: string, initial: T) {
  const [s, set] = useState({ key, value: initial });
  if (s.key !== key) set({ key, value: initial });
  return [s.key === key ? s.value : initial, (value: T) => set({ key, value })] as const;
}
