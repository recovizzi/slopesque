// Small pieces of the ?kit page's sections (not sections themselves: this file is at the root of app/kit/).
import type { ReactNode } from 'react';

/** One variant or state of a piece, with its name under it (« désactivé », « choisi », « sm »…). */
export const KitItem = ({ label, children }: { label: string; children: ReactNode }) => (
  <figure className="kit-item">
    {children}
    <figcaption>{label}</figcaption>
  </figure>
);

/** The 22 trumps of a Tarot, the Excuse first: a row of cards (the Marquee and RichSelect sections). */
export const TRUMPS = [0, ...Array.from({ length: 21 }, (_, i) => i + 1)];
