// The icons of the glass's tone (openspec add-draw-motion): the theme button's pane, half tinted. Drawn as the
// registry's (24 × 24 grid, stroked with currentColor, 2 px, round ends) and merged into ICONS (icons.tsx):
// <Icon name="glassTone" />.
import type { ReactElement } from 'react';

export const GLASS_ICONS = {
  glassTone: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M12 4v16" />
      <path d="M12 4H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6z" fill="currentColor" fillOpacity=".5" stroke="none" />
    </>
  ),
} satisfies Record<string, ReactElement>;
