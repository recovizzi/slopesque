// The rules of a game, in a window: a `Modal` (size `lg`, its ✕ in the head, closed by Escape or a click outside, the
// focus given back to the « Règles du jeu » button), one `RulesSection` per part (a line above it, its <h3> title).
// RulesModal props: `title` (« Tarot — les règles »: the window's title and name), `onClose`, `children` (its
// sections), `className` (the e2e's mark). RulesSection props: `title`, `children` (its text: <p>, a `Note`, examples).
// CSS custom properties: those of `Modal`. Historical class: `.rules` on the window (`.modal.rules`: the e2e read
// `.rules [aria-label="Fermer"]`).
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Modal } from '../composites/Modal';

export interface RulesModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

export const RulesModal = ({ title, onClose, children, className }: RulesModalProps) => (
  <Modal title={title} className={cls('rules', className)} size="lg" closeButton onClose={onClose}>
    {children}
  </Modal>
);

export const RulesSection = ({ title, children }: { title: ReactNode; children: ReactNode }) => (
  <section>
    <h3>{title}</h3>
    {children}
  </section>
);
