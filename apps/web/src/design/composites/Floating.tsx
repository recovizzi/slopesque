// A window floating next to the button that opened it (the emoji picker, the GIF window): fixed, placed by
// lib/floating.ts floatingBox (above the button when there is room, else below; its right edge on the button's),
// closed by a pointer down outside it and its button, Escape (useEscape: the piece opened last takes it, before the
// shell's listener on `window`) or a resize of the panel. Rendered only while open (its owner stops rendering it
// on `onClose`). `portal`: rendered in <body>, out of a drawer's transform and stacking. `fit`: its height its
// content's, at most `maxH` (a small menu next to a link: FloatingMenu), else `maxH` (within the view); `hug`, with
// `fit`: its width its content's too, at most `maxW` (a menu: its longest entry on one line, never wider than it
// needs), else `maxW`. `under`:
// placed as a menu against a link (lib/floating.ts menuBox: just below it, its left edge on the link's).
// Its surface: `.pop` (floating.css: fixed, at the floating windows' depth --z-pop, rounded, shadowed, clipped; hidden
// with `hidden`); its background and border are its content's (the emoji picker draws its own), unless `surface`:
// the window's own, the theme's (`.pop-surface`: --surface, its border and text — a colour panel, the GIF window).
// Opened from the glass (its anchor in a `.glass` or a `.glass-tone`): `.glass-tone`, what it holds in the glass's
// colours (glass.css: a Menu dark, its text light — openspec ui-library, « Contrôles sur le verre ») and in the tone of
// the interface it is in (GlassTone: `data-glass`).
// Opened from a window (a Modal: its anchor, or `from`, in a `.modal`): over that window, not under it (`.over-window`,
// --z-pop-window). `from`: where it opened from when its anchor is not there (a context menu's point, in <body>).
// Props: anchor, from, onClose, maxW, maxH, fit, hug, under, portal, surface, onPlace, ref, className (its own layout:
// `.gif-pop`), the div's attributes.
import { useEffect, useLayoutEffect, useRef, type HTMLAttributes, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { floatingBox, menuBox } from '../../lib/floating';
import { cls } from '../cls';
import { useEscape } from '../hooks';
import { useGlassTone } from './GlassTone';

/** A glass surface, or what opened from one: what a Floating opened from it takes its colours from. */
const GLASS = '.glass, .glass-tone';
/** A window (Modal): what floats from it goes over it. */
const WINDOW = '.modal';
/** The view's sides kept free (lib/floating.ts: 8 px each). */
const FIT_MARGIN = 16;

export interface FloatingProps extends HTMLAttributes<HTMLDivElement> {
  anchor: Element;
  /** Where it opened from, when its anchor is elsewhere (a point of the view): a window's piece goes over the window. */
  from?: Element | null;
  onClose: () => void;
  maxW?: number;
  maxH?: number;
  /** Its height its content's (at most maxH). */
  fit?: boolean;
  /** With `fit`: its width its content's too (at most maxW). */
  hug?: boolean;
  /** Placed as a menu against a link: just below it, left edges aligned. */
  under?: boolean;
  portal?: boolean;
  /** Its own surface: the theme's background, border and text (the glass tone's when opened from the glass). */
  surface?: boolean;
  /** Its size once placed (for what it holds). */
  onPlace?: (size: { width: number; height: number }) => void;
  ref?: Ref<HTMLDivElement>;
}

export function Floating({
  anchor,
  from,
  onClose,
  maxW = 352,
  maxH = 380,
  fit = false,
  hug = false,
  under = false,
  portal,
  surface = false,
  onPlace,
  ref,
  className,
  ...rest
}: FloatingProps) {
  const el = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, onPlace });
  useLayoutEffect(() => {
    latest.current = { onClose, onPlace };
  });
  useLayoutEffect(() => {
    const node = el.current!;
    let h = maxH,
      w = maxW;
    if (fit) {
      // its content's width (hug), then its content's height at the width it will have
      const room = Math.min(maxW, innerWidth - FIT_MARGIN);
      if (hug) {
        Object.assign(node.style, { width: 'max-content', height: 'auto' });
        w = Math.min(room, Math.ceil(node.getBoundingClientRect().width) || room);
      }
      Object.assign(node.style, { width: `${hug ? w : room}px`, height: 'auto' });
      h = Math.min(maxH, node.scrollHeight);
    }
    const view = { width: innerWidth, height: innerHeight };
    const b = (under ? menuBox : floatingBox)(anchor.getBoundingClientRect(), view, w, h);
    Object.assign(node.style, {
      width: `${b.width}px`,
      height: `${b.height}px`,
      top: `${b.top}px`,
      left: `${b.left}px`,
    });
    latest.current.onPlace?.({ width: b.width, height: b.height });
  }, [anchor, maxW, maxH, fit, hug, under]);
  useEscape(() => latest.current.onClose());
  useEffect(() => {
    const close = () => latest.current.onClose();
    const down = (e: PointerEvent) => {
      const path = e.composedPath();
      if (el.current && !path.includes(el.current) && !path.includes(anchor)) close();
    };
    document.addEventListener('pointerdown', down, true);
    addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      removeEventListener('resize', close);
    };
  }, [anchor]);

  const setRef = (node: HTMLDivElement | null) => {
    el.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };
  // opened from the glass (its anchor on a glass surface, or in what opened from one): the glass's colours (glass.css)
  const glass = anchor.closest(GLASS) !== null;
  const overWindow = (from ?? anchor).closest(WINDOW) !== null;
  const tone = useGlassTone();
  const win = (
    <div
      ref={setRef}
      className={cls('pop', surface && 'pop-surface', glass && 'glass-tone', overWindow && 'over-window', className)}
      data-glass={glass ? tone : null}
      {...rest}
    />
  );
  return portal ? createPortal(win, document.body) : win;
}
