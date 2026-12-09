// Partie, read only (GameInfo): a setting's value made of two ends, an arrow between them (the Demi-disque's ends).
import type { ReactNode } from 'react';

export const Ends = ({ from, to }: { from: ReactNode; to: ReactNode }) => (
  <>
    {from} <span className="ro-arrow">↔</span> {to}
  </>
);
