// The app's table (openspec: add-decks-app, « Le tapis de l'application »): the card games' felt, cards laid on it
// that tilt under the pointer (Tilt) and that the pointer moves — picked up (lifted, a bigger shadow), leaning with
// their speed, thrown (they slide on, slow down, bounce off the rim: layout.ts), put down where they stop, the last
// one touched on top. A click without moving opens the card. `slots`: each card has its place (a set's 22 cards in
// their order); a card dropped on another swaps their pictures (onSwap), then goes back to its place. Keyboard: each
// card a button — Entrée opens it, Espace takes it and puts it down, the arrows move it (Maj: further), Échap puts it
// back — and each gesture is said (aria-live). `tidy` changes: the cards back in rows. Positions live here only: a new
// table (another tab) starts tidy. Each card is placed by `transform` (the compositor only).
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Felt, ScrollArea, Tilt, VisuallyHidden, cls, cssVars } from '../../design';
import { drag, placeCard } from './drag';
import { arrow, layout, slotsHeight, type Pos } from './layout';

export interface TableItem {
  id: string;
  /** Its name for screen readers. */
  label: string;
  node: ReactNode;
  /** Under the card: its name, a count… */
  tag?: ReactNode;
}
interface Props {
  items: TableItem[];
  /** The cards' size on the felt. */
  w: number;
  h: number;
  slots?: boolean;
  onOpen?: (id: string) => void;
  onSwap?: (a: string, b: string) => void;
  tidy?: number;
  className?: string;
  children?: ReactNode;
}

export function DeckTable({ items, w, h, slots = false, onOpen, onSwap, tidy = 0, className, children }: Props) {
  const box = useRef<HTMLDivElement>(null),
    pos = useRef(new Map<string, Pos>()),
    was = useRef(new Map<string, Pos>()),
    els = useRef(new Map<string, HTMLElement>()),
    top = useRef(100);
  const [size, setSize] = useState({ w: 0, h: 0 }),
    [held, setHeld] = useState<string | null>(null),
    [target, setTarget] = useState<string | null>(null),
    [say, setSay] = useState('');
  const tagH = slots ? 0 : 26;
  const ids = items.map(i => i.id).join(' ');

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!size.w) return;
    const list = ids.split(' '),
      base = layout(list.length, size.w, w, h, slots, tagH, size.h);
    list.forEach((id, i) => pos.current.set(id, { ...base[i]! }));
    for (const id of list) placeCard(els.current, pos.current, id);
    if (!tidy) return;
    const el = box.current!;
    el.classList.add('is-tidy');
    const t = setTimeout(() => el.classList.remove('is-tidy'), 500);
    return () => clearTimeout(t);
  }, [size, ids, tidy, w, h, slots, tagH]);

  const home = (id: string) => {
    const i = items.findIndex(it => it.id === id);
    return layout(items.length, size.w, w, h, slots, tagH, size.h)[i]!;
  };
  const place = (id: string) => placeCard(els.current, pos.current, id);
  const bounds = () => ({
    x: (box.current?.clientWidth ?? 0) - w - 6,
    y: (box.current?.clientHeight ?? 0) - h - tagH - 6,
  });

  function key(e: KeyboardEvent, id: string, label: string) {
    const p = pos.current.get(id)!;
    if (e.key === 'Enter') return onOpen?.(id);
    if (e.key === ' ') {
      e.preventDefault();
      if (held === id) {
        setHeld(null);
        setSay(`${label} posée.`);
      } else {
        setHeld(id);
        p.z = ++top.current;
        was.current.set(id, { ...p });
        setSay(`${label} prise. Les flèches la déplacent, Espace la pose, Échap la remet.`);
        place(id);
      }
      return;
    }
    if (held !== id) return;
    const mv = arrow(e.key, e.shiftKey),
      max = bounds();
    if (mv) {
      e.preventDefault();
      p.x = Math.max(6, Math.min(max.x, p.x + mv[0]));
      p.y = Math.max(6, Math.min(max.y, p.y + mv[1]));
      place(id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      Object.assign(p, was.current.get(id) ?? home(id));
      setHeld(null);
      setSay(`${label} remise à sa place.`);
      place(id);
    }
  }

  const cards = items.map(it => (
    <div
      key={it.id}
      ref={el => {
        if (el) els.current.set(it.id, el);
        else els.current.delete(it.id);
      }}
      className={cls('dk-item', target === it.id && 'is-target', held === it.id && 'is-held')}
    >
      <span className="dk-card">
        <Tilt
          as="button"
          max={14}
          off={held === it.id}
          lifted={held === it.id}
          aria-label={it.label}
          aria-pressed={held === it.id}
          aria-roledescription="carte déplaçable"
          onPointerDown={e =>
            drag(e, it.id, {
              els: els.current,
              pos: pos.current,
              top,
              slots,
              setHeld,
              setTarget,
              open: id => onOpen?.(id),
              swap: (a, b) => onSwap?.(a, b),
              home,
              bounds,
            })
          }
          onKeyDown={e => key(e, it.id, it.label)}
          onDragStart={e => e.preventDefault()}
        >
          {it.node}
        </Tilt>
      </span>
      {target === it.id && <span className="dk-swap-hint">Échanger</span>}
      {it.tag && <div className="dk-tag">{it.tag}</div>}
    </div>
  ));
  return (
    <Felt
      className={cls('dk-felt', slots && 'is-slots', className)}
      style={cssVars({ 'dk-w': `${w}px`, 'dk-h': `${h}px` })}
    >
      {slots ? (
        <ScrollArea className="dk-scroll">
          <div
            ref={box}
            className="dk-field"
            style={{ height: size.w ? slotsHeight(items.length, size.w, w, h) : undefined }}
          >
            {cards}
          </div>
        </ScrollArea>
      ) : (
        <div ref={box} className="dk-field is-free">
          {cards}
        </div>
      )}
      {children}
      <VisuallyHidden aria-live="polite">{say}</VisuallyHidden>
    </Felt>
  );
}
