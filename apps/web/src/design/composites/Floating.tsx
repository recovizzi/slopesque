// A window floating next to the button that opened it (the emoji picker, the GIF window): fixed, placed by
// lib/floating.ts floatingBox (above the button when there is room, else below; its right edge on the button's),
// closed by a pointer down outside it and its button, Escape (on the document: before the windows and the drawers
// behind, which listen on `window`) or a resize of the panel. Rendered only while open (its owner stops rendering it
// on `onClose`). `portal`: rendered in <body>, out of a drawer's transform and stacking. `fit`: its height its
// content's, at most `maxH` (a small menu next to a link: FloatingMenu), else `maxH` (within the view). `under`:
// placed as a menu against a link (lib/floating.ts menuBox: just below it, its left edge on the link's).
// Its surface: `.pop` (floating.css: fixed, at the floating windows' depth --z-pop, rounded, shadowed, clipped; hidden
// with `hidden`); its background and border are its content's (the GIF window draws them, the emoji picker its own).
// Opened from the glass (its anchor in a `.glass` or a `.glass-tone`): `.glass-tone`, what it holds in the glass's
// colours (glass.css: a Menu dark, its text light — openspec ui-library, « Contrôles sur le verre ») and in the tone of
// the interface it is in (GlassTone: `data-glass`).
// Props: anchor, onClose, maxW, maxH, fit, under, portal, onPlace, ref, className (its own look: `.gif-pop`), the div's
// attributes.
import { useEffect, useLayoutEffect, useRef, type HTMLAttributes, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { floatingBox, menuBox } from '../../lib/floating';
import { cls } from '../cls';
import { useGlassTone } from './GlassTone';

/** A glass surface, or what opened from one: what a Floating opened from it takes its colours from. */
const GLASS = '.glass, .glass-tone';
/** The view's sides kept free (lib/floating.ts: 8 px each). */
const FIT_MARGIN = 16;

export interface FloatingProps extends HTMLAttributes<HTMLDivElement> {
  anchor: Element;
  onClose: () => void;
  maxW?: number;
  maxH?: number;
  /** Its height its content's (at most maxH). */
  fit?: boolean;
  /** Placed as a menu against a link: just below it, left edges aligned. */
  under?: boolean;
  portal?: boolean;
  /** Its size once placed (for what it holds). */
  onPlace?: (size: { width: number; height: number }) => void;
  ref?: Ref<HTMLDivElement>;
}

export function Floating({
  anchor,
  onClose,
  maxW = 352,
  maxH = 380,
  fit = false,
  under = false,
  portal,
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
    let h = maxH;
    if (fit) {
      // its content's height at the width it will have
      Object.assign(node.style, { width: `${Math.min(maxW, innerWidth - FIT_MARGIN)}px`, height: 'auto' });
      h = Math.min(maxH, node.scrollHeight);
    }
    const view = { width: innerWidth, height: innerHeight };
    const b = (under ? menuBox : floatingBox)(anchor.getBoundingClientRect(), view, maxW, h);
    Object.assign(node.style, {
      width: `${b.width}px`,
      height: `${b.height}px`,
      top: `${b.top}px`,
      left: `${b.left}px`,
    });
    latest.current.onPlace?.({ width: b.width, height: b.height });
  }, [anchor, maxW, maxH, fit, under]);
  useEffect(() => {
    const close = () => latest.current.onClose();
    const down = (e: PointerEvent) => {
      const path = e.composedPath();
      if (el.current && !path.includes(el.current) && !path.includes(anchor)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      close();
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key);
    addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key);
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
  const tone = useGlassTone();
  const win = (
    <div
      ref={setRef}
      className={cls('pop', glass && 'glass-tone', className)}
      data-glass={glass ? tone : null}
      {...rest}
    />
  );
  return portal ? createPortal(win, document.body) : win;
}
