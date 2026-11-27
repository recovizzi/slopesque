// Small pieces of the ?kit page's sections (not sections themselves: this file is at the root of app/kit/).
import type { ReactNode } from 'react';

/** One variant or state of a piece, with its name under it (« désactivé », « choisi », « sm »…). */
export const KitItem = ({ label, children }: { label: string; children: ReactNode }) => (
  <figure className="kit-item">
    {children}
    <figcaption>{label}</figcaption>
  </figure>
);
