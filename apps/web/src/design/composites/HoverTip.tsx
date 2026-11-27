// The names behind a count ([data-names]: who reacted, who answered a poll's choice), in a small tip (`.tip`, in
// <body>) above it while it is hovered — anywhere in the panel, so rendered once (app/App.tsx). The tip only holds
// text. A reply's quoted message, whole, is the chat's own bubble (features/chat/messages/Reply.tsx QuotePop).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bubbleAt } from '../../lib/floating';

export function HoverTip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; target: Element } | null>(null);
  useEffect(() => {
    const over = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target.closest<HTMLElement | SVGElement>('[data-names]') : null;
      setTip(t?.dataset.names ? { text: t.dataset.names, target: t } : null);
    };
    const leave = () => setTip(null);
    document.addEventListener('pointerover', over);
    document.addEventListener('pointerleave', leave);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerleave', leave);
    };
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!tip || !el) return;
    const at = bubbleAt(
      tip.target.getBoundingClientRect(),
      { width: el.offsetWidth, height: el.offsetHeight },
      innerWidth,
      true,
    );
    Object.assign(el.style, { left: `${at.left}px`, top: `${at.top}px` });
  }, [tip]);
  return createPortal(
    <div ref={ref} className="tip" hidden={!tip}>
      {tip?.text}
    </div>,
    document.body,
  );
}
