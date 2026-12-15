// A window over the whole panel (`.modal` above `.modal-backdrop`): its title (`<h2>`, and its accessible name), a
// close button in its head if asked (`.rules-head`), closed by Escape (useEscape: the drawer behind stays open) and
// by a click on the backdrop. `as="form"`: a window whose buttons submit it. Its buttons: <ModalButtons> (one under
// the other when they don't hold on a row) at the end of what it holds, or the `buttons` prop: then they stay under
// the scrolling body (`.modal-foot`), always in view however low the panel; a line of text in it:
// `<p className="modal-text">`.
// size: `sm` (380 px, the default), `md` (440), `lg` (560: the rules of a game, the activities). `tone="glass"`: a
// window opened from an overlay on the glass (Dessin's), in the glass's colours (`.glass-tone`, glass.css: dark, its
// text light, its fields, buttons and lists following) and the tone of the interface it is in (GlassTone).
// Focus (openspec ui-library, « Accessibilité des composants »): on opening, its first control (the head's ✕ only when
// there is no other; a control already focused by `autoFocus` keeps it); Tab and Shift+Tab go round inside it; on
// closing, the focus goes back to what had it before (its trigger), unless it has moved elsewhere meanwhile.
// CSS custom properties (set on the feature's own class): --modal-width (a width outside the sizes), --modal-gap (the
// space between the parts of a form window, --space-6). What it holds scrolls in a ScrollArea (`.modal-body`), the
// window's frame around it.
import { useRef, type FormEventHandler, type ReactNode } from 'react';
import { cls } from '../cls';
import { focusables, useEscape, useFocusTrap, useStackedRow } from '../hooks';
import { IconButton } from '../primitives/IconButton';
import { useGlassTone } from './GlassTone';
import { ScrollArea } from './ScrollArea';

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
  /** `glass`: opened from an overlay on the glass, in its colours. */
  tone?: 'plain' | 'glass';
  /** Its buttons (the way back first, the action last), kept in view under the scrolling body: a tall window. */
  buttons?: ReactNode;
}

/** The control to focus on opening: the first one outside the head, else the ✕, else the window itself. */
function firstControl(box: HTMLElement) {
  const all = focusables(box),
    head = box.querySelector('.rules-head');
  return all.find(e => !head?.contains(e)) ?? all[0] ?? box;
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
  tone = 'plain',
  buttons,
}: ModalProps) {
  useEscape(onClose, escape);
  const glassTone = useGlassTone();
  const [hold, trapTab] = useFocusTrap(firstControl);

  const head = closeButton ? (
    <div className="rules-head">
      <h2>{title}</h2>
      <IconButton icon="close" label="Fermer" size="sm" onClick={onClose} />
    </div>
  ) : (
    <h2>{title}</h2>
  );
  const body = (
    <>
      <ScrollArea viewClassName={cls('modal-body', as === 'form' && 'form', buttons != null && 'has-foot')}>
        {head}
        {children}
      </ScrollArea>
      {buttons != null && (
        <div className="modal-foot">
          <ModalButtons>{buttons}</ModalButtons>
        </div>
      )}
    </>
  );
  const props = {
    ref: hold,
    className: cls('modal', size !== 'sm' && size, tone === 'glass' && 'glass-tone', className),
    'data-glass': tone === 'glass' ? glassTone : null,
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
          {body}
        </form>
      ) : (
        <div {...props}>{body}</div>
      )}
    </>
  );
}

/** The buttons of a window, at its bottom right (`.modal-buttons`): the way back first, the action last. When they
 *  don't hold on one row they go one under the other, each as wide as the window, the action on top (`.is-stacked`,
 *  measured: useStackedRow) — no window sets it; the keyboard's order stays the code's. */
export function ModalButtons({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  useStackedRow(row);
  return (
    <div ref={row} className="modal-buttons">
      {children}
    </div>
  );
}
