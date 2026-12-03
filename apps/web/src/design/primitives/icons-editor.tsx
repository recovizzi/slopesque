// The icons of the text editor's tools (openspec: add-richtext-app): the marks, the paragraph styles, the lists and
// blocks, a media's alignment, the history. Drawn as the registry's (24 × 24 grid, stroked with currentColor, 2 px,
// round ends) and merged into ICONS (icons.tsx): <Icon name="bold" />. Kept apart so the registry stays short.
import type { ReactElement } from 'react';

export const EDITOR_ICONS = {
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M19 4h-9M14 20H5M15 4 9 20" />,
  underline: <path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16" />,
  strike: (
    <path d="M16.5 7C15.8 5.3 14 4 11.8 4 9.2 4 7.3 5.5 7.3 7.6c0 1.3.6 2.3 1.9 3M4 12h16M15.6 14.2c.8.6 1.2 1.4 1.2 2.4 0 2.1-2.1 3.4-4.9 3.4-2.3 0-4.2-1-4.9-2.7" />
  ),
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />,
  codeBlock: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m10 9.5-2.5 2.5 2.5 2.5M14 9.5l2.5 2.5-2.5 2.5" />
    </>
  ),
  heading: <path d="M6 4v16M18 4v16M6 12h12" />,
  listBullet: (
    <>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeWidth="3" />
    </>
  ),
  listOrdered: (
    <>
      <path d="M11 6h9M11 12h9M11 18h9" />
      <path d="M4 4.5 5.5 4v5M4 14.5a1.6 1.6 0 0 1 3 .6c0 1-3 2.2-3 3.4h3" strokeWidth="1.6" />
    </>
  ),
  checklist: (
    <>
      <rect x="3" y="4" width="6" height="6" rx="1.2" />
      <path d="m3.5 17 2 2 3.5-4M13 7h8M13 17h8" />
    </>
  ),
  quote: (
    <path d="M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v4c0 3-1.5 5-4 6M19 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v4c0 3-1.5 5-4 6" />
  ),
  separator: (
    <>
      <path d="M3 12h18" />
      <path d="M7 6h10M7 18h10" strokeOpacity=".4" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2" />
      <path d="m21 16-5-5L5 20" />
    </>
  ),
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
  redo: (
    <>
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
    </>
  ),
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  at: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
    </>
  ),
  caption: (
    <>
      <rect x="3" y="3" width="18" height="12" rx="2" />
      <path d="M6 19h12M9 22h6" />
    </>
  ),
  alignLeft: <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />,
  alignCenter: <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />,
  alignRight: <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />,
} satisfies Record<string, ReactElement>;
