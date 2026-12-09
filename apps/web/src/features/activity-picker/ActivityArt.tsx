// The small pictures of the /activity window (80 × 52): clear at a glance, the same colours in both themes (a
// picture, not the interface: its colours are its own, the `--act-*` properties of activity-picker.css). Each
// activity draws its own (its entry's `window.art`, app/activities.ts).
import type { ReactNode } from 'react';

export const ActivityArt = ({ art }: { art: ReactNode }) => (
  <svg className="act-art" viewBox="0 0 80 52" aria-hidden="true">
    {art}
  </svg>
);
