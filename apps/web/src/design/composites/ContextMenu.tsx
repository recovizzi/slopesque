// The menu of an element's second actions (`.context-area` around it, which has no box of its own: `display: contents`):
// opened by a right click, by a long press of a finger or a pen (`HOLD_MS`, the finger kept still), or by Shift+F10 /
// the Menu key on what has the focus, then under that element. At a point it opens under the pointer, and anywhere it is
// a FloatingMenu (`place="point"`): in <body>, its width its items', kept inside the panel (the other side of the point,
// or above it, when there is no room). Its entries are a Menu's — MenuItem (`danger`, `keys`…), MenuSection — and the
// arrows go from one to the next; Escape closes it (the layered pieces' rule) and gives the focus back to what had it;
// an item closes it as it acts. A press that opened it by touch does not click what is under the finger. A field that
// is typed in keeps the browser's own menu, and a nested ContextMenu is the one that opens (the first to handle the event).
// Props: label (the menu's accessible name), items(close) (its entries), disabled, children (the element, or several).
// Sheet: context-menu.css (no custom property).
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FloatingMenu } from './Menu';

/** How long a finger must stay down to open the menu. */
export const HOLD_MS = 500;
/** How far a finger may move (px) and still be holding. */
const SLOP = 10;

export interface ContextMenuProps {
  label: string;
  /** The entries (MenuItem, MenuSection); `close` closes the menu and gives the focus back. */
  items: (close: () => void) => ReactNode;
  disabled?: boolean;
  children: ReactNode;
}

/** Where it opens: a point of the view, or an element it goes under. */
type Opening = { x: number; y: number } | { el: HTMLElement };

const typedIn = (t: EventTarget) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));

export function ContextMenu({ label, items, disabled, children }: ContextMenuProps) {
  const [opening, setOpening] = useState<Opening | null>(null);
  const [point, setPoint] = useState<HTMLElement | null>(null);
  /** What had the focus: it gets it back. */
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);

  const open = (at: Opening) => {
    if (opening) return;
    setOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setOpening(at);
  };
  const drop = () => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  };
  const close = () => {
    setOpening(null);
    if (opener?.isConnected) opener.focus();
  };

  const onContextMenu = (e: MouseEvent<HTMLElement>) => {
    if (disabled || e.defaultPrevented || typedIn(e.target)) return;
    e.preventDefault();
    // a menu key without a pointer reports no position: the element it was pressed on
    const keyboard = e.clientX === 0 && e.clientY === 0 && e.target instanceof HTMLElement;
    open(keyboard ? { el: e.target as HTMLElement } : { x: e.clientX, y: e.clientY });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (disabled || e.defaultPrevented || typedIn(e.target)) return;
    if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return;
    e.preventDefault();
    if (e.target instanceof HTMLElement) open({ el: e.target });
  };
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    drop();
    held.current = false;
    if (disabled || e.pointerType === 'mouse' || typedIn(e.target)) return;
    const { clientX: x, clientY: y } = e;
    hold.current = {
      x,
      y,
      timer: setTimeout(() => {
        hold.current = null;
        held.current = true;
        open({ x, y });
      }, HOLD_MS),
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const h = hold.current;
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > SLOP) drop();
  };

  const anchor = !opening ? null : 'el' in opening ? opening.el : point;
  return (
    <div
      className="context-area"
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={drop}
      onPointerCancel={drop}
      onClickCapture={e => {
        if (!held.current) return;
        held.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {children}
      {opening &&
        'x' in opening &&
        createPortal(
          <span ref={setPoint} className="context-point" style={{ left: opening.x, top: opening.y }} />,
          document.body,
        )}
      {anchor && (
        <FloatingMenu anchor={anchor} place="point" focusBack={opener} label={label} onClose={close}>
          {items(close)}
        </FloatingMenu>
      )}
    </div>
  );
}
