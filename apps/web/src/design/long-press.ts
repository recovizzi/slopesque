// A button's second action, by a long press: the pointer held down `ms` (2 s by default) does `onLong` at once,
// still held, and the click that ends that press is swallowed; at the keyboard, Maj + Entrée or Maj + Espace does it
// (and not the click). A plain click, Entrée or Espace does `onClick`. Spread the handlers on the button (Button,
// IconButton…); its tooltip says it (« Étape d'avant — appui long ou Maj : le Début »).
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

/** How long a press must be held to be a long press. */
export const LONG_PRESS_MS = 2000;

export interface LongPressHandlers {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerLeave: () => void;
  onPointerCancel: () => void;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  onKeyUp: (e: KeyboardEvent<HTMLElement>) => void;
}

const isPress = (e: KeyboardEvent<HTMLElement>) => e.key === 'Enter' || e.key === ' ';

/** The handlers of a button with a click and a long press (see the head comment). */
export function useLongPress(onClick: () => void, onLong: () => void, ms = LONG_PRESS_MS): LongPressHandlers {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The press under way was long: its click is swallowed. */
  const long = useRef(false);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onPointerDown: e => {
      stop();
      long.current = false;
      if (e.button !== 0) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        long.current = true;
        onLong();
      }, ms);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onClick: () => {
      if (long.current) long.current = false;
      else onClick();
    },
    onKeyDown: e => {
      long.current = false;
      if (!e.shiftKey || !isPress(e)) return;
      e.preventDefault();
      onLong();
    },
    onKeyUp: e => {
      if (e.shiftKey && isPress(e)) e.preventDefault();
    },
  };
}
