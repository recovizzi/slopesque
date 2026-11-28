// A short message that comes and goes (`.toast`), shown by a Toaster (`.toaster`: fixed above everything, a window
// included, the newest last; just above the stage's bottom band, the element marked `data-toast-floor`, else at the
// bottom of the panel: toast.css). Dark glass, readable over anything (its tone a bar on its left). Said by a screen reader as it appears:
// role="status" for an information or a success, role="alert" for an error (tone="danger"). It disappears by itself
// after `duration` ms, 3 s at most (3 s by default) or by its ✕ (« Fermer »): both call `onClose`, and its owner
// drops it. A Toast shown alone (the ?kit's still samples) may take duration 0: until closed; a Toaster never does.
// Toast props: tone (`neutral`, the default; `ok`; `danger`), duration, onClose, className, children.
// Toaster props: toasts (ToastItem[], held by the owner: a crochet of app/ fed by the store), onClose(id).
// CSS custom properties (toast.css): --toast-bg, --toast-ink, --toast-line (its border),
// --toast-opacity and --toast-backdrop (a translucent surface over a blurred page), --toast-shadow (its box-shadow)
// and --toast-tone (the tone's colour, set by tone).
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { IconButton } from '../primitives/IconButton';

/** The longest a Toast stays (openspec ui-library, « Un Toast lisible, jamais sur l'information d'une scène »). */
const MAX_MS = 3000;
/** A Toaster's toast: its own duration, at most 3 s; none (or 0) is 3 s. */
const inToaster = (ms: number | undefined) => Math.min(ms || MAX_MS, MAX_MS);

export type ToastTone = 'neutral' | 'ok' | 'danger';
export interface ToastProps {
  tone?: ToastTone;
  duration?: number;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

export function Toast({ tone = 'neutral', duration = MAX_MS, onClose, className, children }: ToastProps) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!duration) return;
    const timer = setTimeout(() => close(), Math.min(duration, MAX_MS));
    return () => clearTimeout(timer);
  }, [duration]);
  return (
    <div className={cls('toast', tone !== 'neutral' && tone, className)} role={tone === 'danger' ? 'alert' : 'status'}>
      <span className="toast-text">{children}</span>
      <IconButton icon="close" label="Fermer" size="sm" onClick={onClose} />
    </div>
  );
}

export interface ToastItem {
  id: string | number;
  message: ReactNode;
  tone?: ToastTone;
  duration?: number;
}
export interface ToasterProps {
  toasts: readonly ToastItem[];
  onClose: (id: ToastItem['id']) => void;
}

export const Toaster = ({ toasts, onClose }: ToasterProps) => (
  <div className="toaster">
    {toasts.map(t => (
      <Toast key={t.id} tone={t.tone} duration={inToaster(t.duration)} onClose={() => onClose(t.id)}>
        {t.message}
      </Toast>
    ))}
  </div>
);
