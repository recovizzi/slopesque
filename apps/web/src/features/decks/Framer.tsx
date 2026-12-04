// The framing of a card's picture (openspec: add-decks-app, « Cadrer une image de carte »): the card drawn as the game
// draws it, the picture inside to move (a drag) and to zoom (the wheel; the slider beside), what the frame cuts shown
// dimmed around the card, golden guides while the pointer is over it. `card(picture)` draws the card around the
// picture (TrumpCard, BackFace: their numbers and edges always above it); `framed` gives that picture placed as the
// framing says, for the previews at real size.
import { useState, type PointerEvent, type ReactNode, type WheelEvent } from 'react';
import type { CardShape } from '@slopesque/shared';
import { cls } from '../../design';
import type { Source } from './image';
import { AREAS, dragged, placed, zoomed, type Framing } from './model';

/** The picture placed in a card of this shape (in the card's units, viewBox 60 × 84). */
export function framed(shape: CardShape, src: Source, f: Framing, className?: string) {
  const a = AREAS[shape],
    p = placed(src, a, f);
  return <image className={className} href={src.url} x={a.x + p.x} y={a.y + p.y} width={p.w} height={p.h} />;
}

interface Props {
  shape: CardShape;
  src: Source | null;
  framing: Framing;
  onFraming: (f: Framing) => void;
  /** The card around a picture. */
  card: (picture: ReactNode) => ReactNode;
  /** The guides over the card (its frame, its numbers' corners). */
  guides?: ReactNode;
  label: string;
}

export function Framer({ shape, src, framing, onFraming, card, guides, label }: Props) {
  const [dragging, setDragging] = useState(false);
  const area = AREAS[shape];
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!src || e.button !== 0) return;
    e.preventDefault(); // a drag of the picture, never a selection of the card's numbers (decks-frame.css too)
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    setDragging(true);
    const k = 108 / el.getBoundingClientRect().width,
      start = { x: e.clientX, y: e.clientY, f: framing };
    const move = (ev: globalThis.PointerEvent) =>
      onFraming(dragged(src, area, start.f, (ev.clientX - start.x) * k, (ev.clientY - start.y) * k));
    const up = () => {
      setDragging(false);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const wheel = (e: WheelEvent<SVGSVGElement>) => {
    if (src) onFraming(zoomed(framing, framing.zoom - e.deltaY / 600));
  };
  return (
    <svg
      className={cls('dk-frame-svg', dragging && 'is-dragging', !src && 'is-empty')}
      viewBox="-24 -24 108 132"
      onPointerDown={down}
      onWheel={wheel}
      role="img"
      aria-label={label}
    >
      {src && framed(shape, src, framing, 'dk-bleed')}
      {/* the card's own svg sized by its viewport (a nested svg's CSS size is not applied everywhere) */}
      <svg width="60" height="84" viewBox="0 0 60 84">
        {card(src ? framed(shape, src, framing) : null)}
      </svg>
      <g className="dk-guides" aria-hidden="true">
        <rect x={area.x} y={area.y} width={area.w} height={area.h} rx="4.5" />
        <path className="dk-guide-mid" d={`M30 ${area.y} V${area.y + area.h} M${area.x} 42 H${area.x + area.w}`} />
        {guides}
      </g>
    </svg>
  );
}
