// The menu of an element's second actions (`.context-area` around it, which has no box of its own: `display:
// contents`): opened by a right click, by a long press of a finger or a pen (`TOUCH_HOLD_MS`, the finger kept still:
// the library's long press, pointer-drag.ts), or by Shift+F10 / the Menu key on what has the focus, then under that
// element. At a point it opens under the pointer, and anywhere it is a FloatingMenu (`place="point"`): in <body>, its
// width its items', kept inside the panel (the other side of the point, or above it, when there is no room), over the
// window its element is in (its area is where it comes `from`). Its entries are a Menu's — MenuItem (`danger`,
// `keys`…), MenuSection — and the arrows go from one to the next; Escape closes it (the layered pieces' rule) and gives
// the focus back to what had it; an item closes it as it acts. A press that opened it by touch does not click what is
// under the finger. A field that is typed in keeps the browser's own menu, and a nested ContextMenu is the one that
// opens (the first to handle the event).
// `touchHold={false}`: a finger's long press belongs to the element (it picks it up to move it): it opens neither this
// menu nor the browser's own; the element then gives its menu a button of its own (« ⋯ »). A pen still holds.
// Props: label (the menu's accessible name), items(close) (its entries), disabled, touchHold (true by default),
// children (the element, or several).
// Sheet: context-menu.css (no custom property).
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { takesKeys } from '../../lib/typing';
import { TOUCH_HOLD_MS, TOUCH_SLOP } from '../pointer-drag';
import { FloatingMenu } from './Menu';

export interface ContextMenuProps {
  label: string;
  /** The entries (MenuItem, MenuSection); `close` closes the menu and gives the focus back. */
  items: (close: () => void) => ReactNode;
  disabled?: boolean;
  /** A finger's long press opens the menu (true by default); false: the element takes the long press for itself. */
  touchHold?: boolean;
  children: ReactNode;
}

/** Where it opens: a point of the view, or an element it goes under. */
type Opening = { x: number; y: number } | { el: HTMLElement };

/** The pointer a `contextmenu` event came from, where the browser says it (a PointerEvent). */
const pointerOf = (e: Event) => ('pointerType' in e && typeof e.pointerType === 'string' ? e.pointerType : null);

export function ContextMenu({ label, items, disabled, touchHold = true, children }: ContextMenuProps) {
  const [opening, setOpening] = useState<Opening | null>(null);
  const [point, setPoint] = useState<HTMLElement | null>(null);
  /** Its area: where a menu opened at a point comes from (over the window it is in). */
  const [area, setArea] = useState<HTMLElement | null>(null);
  /** What had the focus: it gets it back. */
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);
  /** A finger is down on it (with `touchHold` off, the browser's menu of its long press is held back). */
  const touching = useRef(false);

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
    if (disabled || e.defaultPrevented || takesKeys(e.target)) return;
    e.preventDefault();
    if (!touchHold && (touching.current || pointerOf(e.nativeEvent) === 'touch')) return;
    // a menu key without a pointer reports no position: the element it was pressed on
    const keyboard = e.clientX === 0 && e.clientY === 0 && e.target instanceof HTMLElement;
    open(keyboard ? { el: e.target as HTMLElement } : { x: e.clientX, y: e.clientY });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (disabled || e.defaultPrevented || takesKeys(e.target)) return;
    if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return;
    e.preventDefault();
    if (e.target instanceof HTMLElement) open({ el: e.target });
  };
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    drop();
    held.current = false;
    touching.current = e.pointerType === 'touch';
    if (disabled || e.pointerType === 'mouse' || takesKeys(e.target)) return;
    if (!touchHold && e.pointerType === 'touch') return;
    const { clientX: x, clientY: y } = e;
    hold.current = {
      x,
      y,
      timer: setTimeout(() => {
        hold.current = null;
        held.current = true;
        open({ x, y });
      }, TOUCH_HOLD_MS),
    };
  };
  const lift = () => {
    touching.current = false;
    drop();
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const h = hold.current;
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > TOUCH_SLOP) drop();
  };

  const anchor = !opening ? null : 'el' in opening ? opening.el : point;
  return (
    <div
      ref={setArea}
      className="context-area"
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={lift}
      onPointerCancel={lift}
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
        <FloatingMenu anchor={anchor} from={area} place="point" focusBack={opener} label={label} onClose={close}>
          {items(close)}
        </FloatingMenu>
      )}
    </div>
  );
}
