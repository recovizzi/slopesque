// A window over the whole panel (`.modal` above `.modal-backdrop`): its title (`<h2>`, and its accessible name), a
// close button in its head if asked (`.rules-head`), closed by Escape (useEscape: the drawer behind stays open) and
// by a click on the backdrop. `as="form"`: a window whose buttons submit it. Its buttons: <ModalButtons>; a line of
// text in it: `<p className="modal-text">`.
// size: `sm` (380 px, the default), `md` (440), `lg` (560: the rules of a game, the activities).
// Focus (openspec ui-library, « Accessibilité des composants »): on opening, its first control (the head's ✕ only when
// there is no other; a control already focused by `autoFocus` keeps it); Tab and Shift+Tab go round inside it; on
// closing, the focus goes back to what had it before (its trigger), unless it has moved elsewhere meanwhile.
// CSS custom properties (set on the feature's own class): --modal-width (a width outside the sizes), --modal-gap (the
// space between the parts of a form window, --space-6).
import { useLayoutEffect, useRef, useState, type FormEventHandler, type KeyboardEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { focusables, useEscape } from '../hooks';
import { IconButton } from '../primitives/IconButton';

export type ModalSize = 'sm' | 'md' | 'lg';
export interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  size?: ModalSize;
  /** A ✕ in the head of the window. */
  closeButton?: boolean;
  as?: 'div' | 'form';
  onSubmit?: FormEventHandler<HTMLFormElement>;
  /** `alertdialog`: a message that must be read (the server lost a game…). */
  role?: 'dialog' | 'alertdialog';
  /** Closed by Escape (default); false when the caller handles Escape itself. */
  escape?: boolean;
}

/** The control to focus on opening: the first one outside the head, else the ✕, else the window itself. */
function firstControl(box: HTMLElement) {
  const all = focusables(box),
    head = box.querySelector('.rules-head');
  return all.find(e => !head?.contains(e)) ?? all[0] ?? box;
}

/** Tab past the last control comes back to the first, Shift+Tab before the first goes to the last. */
function trapTab(e: KeyboardEvent<HTMLElement>) {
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

export function Modal({
  title,
  onClose,
  children,
  className,
  size = 'sm',
  closeButton,
  as = 'div',
  onSubmit,
  role = 'dialog',
  escape = true,
}: ModalProps) {
  useEscape(onClose, escape);
  const box = useRef<HTMLElement | null>(null);
  // what had the focus when it opened: read at the first render, before an `autoFocus` inside takes it
  const [trigger] = useState(() => (typeof document === 'undefined' ? null : document.activeElement));
  useLayoutEffect(() => {
    const el = box.current!;
    if (!el.contains(document.activeElement)) firstControl(el).focus();
    return () => {
      const now = document.activeElement;
      const lost = !now || now === document.body || el.contains(now);
      if (lost && trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [trigger]);

  const head = closeButton ? (
    <div className="rules-head">
      <h2>{title}</h2>
      <IconButton icon="close" label="Fermer" size="sm" onClick={onClose} />
    </div>
  ) : (
    <h2>{title}</h2>
  );
  const props = {
    ref: (node: HTMLElement | null) => {
      box.current = node;
    },
    className: cls('modal', size !== 'sm' && size, className),
    role,
    'aria-modal': true,
    'aria-label': title,
    tabIndex: -1,
    onKeyDown: trapTab,
  };
  return (
    <>
      <div className="modal-backdrop" onClick={onClose} />
      {as === 'form' ? (
        <form {...props} onSubmit={onSubmit}>
          {head}
          {children}
        </form>
      ) : (
        <div {...props}>
          {head}
          {children}
        </div>
      )}
    </>
  );
}

/** The buttons of a window, at its bottom right (`.modal-buttons`): the way back first, the action last. */
export const ModalButtons = ({ children }: { children: ReactNode }) => <div className="modal-buttons">{children}</div>;
