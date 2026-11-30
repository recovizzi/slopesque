// A layer over the area of its positioned parent (`.lightbox`; in the panel: everything under its header), its dark
// translucent backdrop (`.lightbox-scrim`) under what it shows (the image viewer). A modal dialog named by `label`
// (role="dialog", aria-modal): it takes the focus on opening (itself: Tab goes to its first control), keeps it (Tab
// and Shift+Tab go round inside it, as in a Modal: useFocusTrap) and gives it back to its trigger when it closes.
// Escape — on the document, before the shell's listeners on `window` — and a click on the backdrop (pressed and
// released on it, not on what it shows) call `onDismiss`; an Escape already handled (the tooltip, a floating window
// over it) or `escape={false}` (its owner has a window open over it) does nothing. It fades in; `leaving` fades it out,
// then `onClosed` (at once under prefers-reduced-motion: no animation at all then). What it shows is placed by its
// owner (absolutely, over the backdrop); an empty part of a container must let the pointer through
// (pointer-events: none) for a click there to reach the backdrop.
// Props: label, onDismiss, leaving, onClosed, escape, className, children. CSS: lightbox.css (--lightbox-scrim: the
// backdrop's colour). Depth: --z-viewer (over the drawers, the effects and a table's results; under the floating
// windows, the tooltip and the Toasts).
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { cls } from '../cls';
import { useFocusTrap } from '../hooks';

export interface LightboxProps {
  label: string;
  /** Escape, a click on the backdrop: its owner closes it (`leaving`). */
  onDismiss: () => void;
  /** Fading out; `onClosed` once gone. */
  leaving?: boolean;
  onClosed?: () => void;
  /** Escape listened to (default); false while a window opened from it is over it. */
  escape?: boolean;
  className?: string;
  children: ReactNode;
}

/** The fade's duration, as --duration (tokens.css). */
const FADE_MS = 200;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const itself = (box: HTMLElement) => box;

export function Lightbox({
  label,
  onDismiss,
  leaving = false,
  onClosed,
  escape = true,
  className,
  children,
}: LightboxProps) {
  const [hold, trapTab] = useFocusTrap(itself);
  const dismiss = useEffectEvent(onDismiss),
    closed = useEffectEvent(() => onClosed?.());
  const fromScrim = useRef(false); // the press started on the backdrop
  useEffect(() => {
    if (!escape || leaving) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      dismiss();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [escape, leaving]);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => closed(), reduced() ? 0 : FADE_MS);
    return () => clearTimeout(t);
  }, [leaving]);
  return (
    <div
      ref={hold}
      className={cls('lightbox', leaving && 'is-leaving', className)}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={trapTab}
      onPointerDownCapture={() => {
        fromScrim.current = false;
      }}
    >
      <div
        className="lightbox-scrim"
        onPointerDown={() => {
          fromScrim.current = true;
        }}
        onClick={() => {
          if (fromScrim.current && !leaving) onDismiss();
        }}
      />
      {children}
    </div>
  );
}
