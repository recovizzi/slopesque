// The library's tooltip: a small tip (`.tip`, in <body>) above what is hovered or focused with the keyboard — anywhere
// in the panel, so rendered once (app/App.tsx; the ?kit page mounts its own). Its text is the target's attribute:
//   data-tip     a piece's tooltip (Timestamp: the full date; Presence: the absence's duration), on an element that
//                takes the focus (tabIndex) and gives the same text to screen readers (aria-describedby or a label)
//   data-names   the names behind a count (who reacted, who answered a poll's choice)
// It shows while the pointer is over the target or the target has the focus; the pointer elsewhere or the focus gone
// hide it, and Escape (that one only: the panel or a window behind stays open). While shown, it follows its target's text (a duration that grows, a name added). Placed by
// lib/floating.ts's bubbleAt: above the target (below it near the top), inside the panel's width. The tip only holds
// text. A button with `aria-expanded="true"` (its menu is open) shows no tip. A reply's quoted message, whole, is the chat's own bubble (features/chat/messages/Reply.tsx QuotePop).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bubbleAt } from '../../lib/floating';

const TARGET = '[data-tip], [data-names]';
const textOf = (el: HTMLElement | SVGElement) => el.dataset.tip ?? el.dataset.names ?? '';

function targetOf(e: Event) {
  const t = e.target instanceof Element ? e.target.closest<HTMLElement | SVGElement>(TARGET) : null;
  // a button whose menu is open has its tip no more: it would lie over the menu
  return t && textOf(t) && t.getAttribute('aria-expanded') !== 'true' ? t : null;
}

export function HoverTip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; target: HTMLElement | SVGElement } | null>(null);
  useEffect(() => {
    const show = (e: Event) => {
      const t = targetOf(e);
      setTip(t ? { text: textOf(t), target: t } : null);
    };
    const hide = () => setTip(null);
    const blur = (e: FocusEvent) => {
      if (targetOf(e)) hide();
    };
    // Escape hides a tip shown, and only that: marked as handled, the window or the panel behind stays open
    // (listened to on the document, before the windows' and the shell's listeners on `window`)
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !ref.current || ref.current.hidden) return;
      e.preventDefault();
      hide();
    };
    document.addEventListener('pointerover', show);
    document.addEventListener('pointerleave', hide);
    document.addEventListener('focusin', show);
    document.addEventListener('focusout', blur);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerover', show);
      document.removeEventListener('pointerleave', hide);
      document.removeEventListener('focusin', show);
      document.removeEventListener('focusout', blur);
      document.removeEventListener('keydown', key);
    };
  }, []);
  const target = tip?.target;
  useEffect(() => {
    if (!target) return;
    const follow = new MutationObserver(() =>
      setTip(t => (t && t.target.getAttribute('aria-expanded') !== 'true' ? { ...t, text: textOf(t.target) } : null)),
    );
    follow.observe(target, { attributeFilter: ['data-tip', 'data-names', 'aria-expanded'] });
    return () => follow.disconnect();
  }, [target]);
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
    <div ref={ref} className="tip" role="tooltip" hidden={!tip}>
      {tip?.text}
    </div>,
    document.body,
  );
}
