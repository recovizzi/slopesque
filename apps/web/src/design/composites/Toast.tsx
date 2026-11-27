// A short message that comes and goes (`.toast`), shown by a Toaster (`.toaster`: fixed at the bottom of the panel,
// above everything, a window included; the newest last). Said by a screen reader as it appears: role="status" for an
// information or a success, role="alert" for an error (tone="danger"). It disappears by itself after `duration` ms
// (5 s by default; 0: until closed) or by its ✕ (« Fermer »): both call `onClose`, and its owner drops it.
// Toast props: tone (`neutral`, the default; `ok`; `danger`), duration, onClose, className (placement), children.
// Toaster props: toasts (ToastItem[], held by the owner: a crochet of app/ fed by the store), onClose(id).
// CSS custom properties (toast.css): --toast-bg, --toast-ink, --toast-line (its border).
import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { IconButton } from '../primitives/IconButton';

export type ToastTone = 'neutral' | 'ok' | 'danger';
export interface ToastProps {
  tone?: ToastTone;
  duration?: number;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

export function Toast({ tone = 'neutral', duration = 5000, onClose, className, children }: ToastProps) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!duration) return;
    const timer = setTimeout(() => close(), duration);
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
      <Toast key={t.id} tone={t.tone} duration={t.duration} onClose={() => onClose(t.id)}>
        {t.message}
      </Toast>
    ))}
  </div>
);
