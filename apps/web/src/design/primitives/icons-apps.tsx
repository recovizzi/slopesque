// The icons of the apps and activities (their tiles in the launcher and the rail, their headers): drawn as the
// registry's (24 × 24 grid, stroked with currentColor, 2 px, round ends) and merged into ICONS (icons.tsx):
// <Icon name="bulb" /> (Propositions, openspec add-proposals-app).
import type { ReactElement } from 'react';

export const APP_ICONS = {
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  richText: (
    <>
      <path d="M4 6h16M4 11h10M4 16h6" />
      <path d="M14 20.5l.8-3.3 5-5 2.5 2.5-5 5z" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5C21 6.4 17 3 12 3z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7.3" r="1" />
      <circle cx="14.6" cy="7.3" r="1" />
    </>
  ),
  cards: (
    <>
      <rect x="3.5" y="6.5" width="10" height="14" rx="1.8" transform="rotate(-12 8.5 13.5)" />
      <rect x="10.5" y="3.5" width="10" height="14" rx="1.8" transform="rotate(10 15.5 10.5)" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  building: (
    <>
      <rect x="4" y="3" width="10" height="18" rx="1" />
      <path d="M14 9h6v12h-6M7.5 7h.01M10.5 7h.01M7.5 11h.01M10.5 11h.01M7.5 15h.01M10.5 15h.01" />
    </>
  ),
  halfDisk: (
    <>
      <path d="M3 18a9 9 0 0 1 18 0z" />
      <path d="M12 18l5-6" />
    </>
  ),
  wheel: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 13V5M12 13l6.9 4M12 13l-6.9 4M12 2v3" />
    </>
  ),
  bulb: (
    <>
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6M10 22h4" />
    </>
  ),
} satisfies Record<string, ReactElement>;
