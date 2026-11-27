// Something is on its way (« Connexion… », « Envoi… »): a line said to screen readers as a status, marked busy.
// Alone it has room around it; in a PageCard (« Connexion au salon… »), the card's padding only.
// Props: `children` (the text), `className`. CSS custom properties: none. Sheet: state.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface LoadingStateProps {
  children: ReactNode;
  className?: string;
}

export function LoadingState({ children, className }: LoadingStateProps) {
  return (
    <p className={cls('note', 'loading-state', 'align-center', className)} role="status" aria-busy="true">
      {children}
    </p>
  );
}
