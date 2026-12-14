// The preview's small behaviours: its controls asleep after 3 s without the mouse, a short pane (its height), the full
// screen, and its keys (Ctrl+Entrée, Tab on the book) caught before the studio's.
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { togglesPreview } from './keys';

/** The controls fade after this long without the mouse or a key (spec F-102). */
export const IDLE_MS = 3000;
/** Under this height the controls hold on one line. */
export const SHORT_BELOW = 460;

/** Whether nothing moved for `IDLE_MS` (`on`: counted while true, awake again each time it turns true), and what wakes
 *  it. */
export function useIdle(on: boolean): [boolean, () => void] {
  const [s, set] = useState({ on, idle: false });
  if (s.on !== on) set({ on, idle: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sleep = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => set(was => ({ ...was, idle: true })), IDLE_MS);
  }, []);
  const poke = useCallback(() => {
    set(was => (was.idle ? { ...was, idle: false } : was));
    sleep();
  }, [sleep]);
  useEffect(() => {
    if (!on) return;
    sleep();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [on, sleep]);
  return [s.on === on && s.idle, poke];
}

/** Whether an element is under `SHORT_BELOW` px high, followed as it resizes (a callback ref). */
export function useShort(): [boolean, (el: HTMLElement | null) => (() => void) | undefined] {
  const [short, setShort] = useState(false);
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const h = e?.contentRect.height ?? 0;
      if (h > 0) setShort(h < SHORT_BELOW);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [short, ref];
}

/** Whether `el` is in full screen, and its toggle. */
export function useFullscreen(el: { current: HTMLElement | null }): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const changed = () => setOn(document.fullscreenElement !== null && document.fullscreenElement === el.current);
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, [el]);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    else void el.current?.requestFullscreen?.().catch(() => {});
  }, [el]);
  return [on, toggle];
}

/** Ctrl+Entrée anywhere and Tab on the book close the preview while it is open: caught first (the capture phase) and
 *  marked handled (`defaultPrevented`), so that the studio's own toggle leaves them. */
export function useToggleKeys(on: boolean, onToggle: () => void): void {
  const toggle = useEffectEvent(onToggle);
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const focused = document.activeElement;
      const onPage = focused instanceof HTMLCanvasElement && focused.classList.contains('mph-preview-canvas');
      if (!togglesPreview(e, onPage)) return;
      e.preventDefault();
      e.stopPropagation();
      toggle();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [on]);
}
