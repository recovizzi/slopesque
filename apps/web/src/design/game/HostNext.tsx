// What comes after a round: the host's button (« Nouvelle manche »), the others' line saying that the host starts the
// next one (« L'hôte lance la manche suivante. »). No element of its own: the button or the line goes where it is put
// (a `ResultsPanel`'s footer).
// Props: `host` (am I the host), `onNext`, `label` (the button's text, « Nouvelle manche »), `waiting` (the others'
// line, « L'hôte lance la manche suivante. »; `null`: nothing for them), `size` (the button's, `md` or `big`),
// `action` (the button's `data-action`: what the e2e click), `children` (the host's own controls instead of the one
// button: « Relancer » and « Modifier la roue »). CSS custom properties: none (those of `Button` and `Note`).
import type { ReactNode } from 'react';
import { Note } from '../composites/Note';
import { Button } from '../primitives/Button';

export interface HostNextProps {
  host: boolean;
  onNext?: () => void;
  label?: ReactNode;
  waiting?: ReactNode;
  size?: 'md' | 'big';
  action?: string;
  children?: ReactNode;
}

export function HostNext({
  host,
  onNext,
  label = 'Nouvelle manche',
  waiting = "L'hôte lance la manche suivante.",
  size = 'md',
  action,
  children,
}: HostNextProps) {
  if (!host) return waiting === null ? null : <Note>{waiting}</Note>;
  return (
    children ?? (
      <Button size={size} data-action={action} onClick={onNext}>
        {label}
      </Button>
    )
  );
}
