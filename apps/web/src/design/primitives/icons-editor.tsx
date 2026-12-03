// The icons of the text editor's tools (openspec: add-richtext-app): the marks, the paragraph styles, the lists and
// blocks, a media's, a line's or a cell's alignment (and a cell's vertical one), the history, the tables (create, rows
// and columns, headers, merge and split). Drawn as the registry's (24 × 24 grid, stroked with currentColor, 2 px,
// round ends) and merged into ICONS (icons.tsx): <Icon name="bold" />. Kept apart so the registry stays short.
import type { ReactElement } from 'react';

export const EDITOR_ICONS = {
  table: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9.5h18M3 14.5h18M9 4v16M15 4v16" />
    </>
  ),
  rowAbove: (
    <>
      <rect x="3" y="11" width="18" height="9" rx="1.5" />
      <path d="M3 15.5h18M9 11v9M15 11v9M12 2.5v6M9 5.5h6" />
    </>
  ),
  rowBelow: (
    <>
      <rect x="3" y="4" width="18" height="9" rx="1.5" />
      <path d="M3 8.5h18M9 4v9M15 4v9M12 15.5v6M9 18.5h6" />
    </>
  ),
  rowRemove: (
    <>
      <path d="M3 4.5h18M3 19.5h18" strokeOpacity=".45" />
      <rect x="3" y="8.5" width="18" height="7" rx="1.5" />
      <path d="m10 10.5 4 3M14 10.5l-4 3" />
    </>
  ),
  colLeft: (
    <>
      <rect x="11" y="3" width="9" height="18" rx="1.5" />
      <path d="M15.5 3v18M11 9h9M11 15h9M2.5 12h6M5.5 9v6" />
    </>
  ),
  colRight: (
    <>
      <rect x="4" y="3" width="9" height="18" rx="1.5" />
      <path d="M8.5 3v18M4 9h9M4 15h9M15.5 12h6M18.5 9v6" />
    </>
  ),
  colRemove: (
    <>
      <path d="M4.5 3v18M19.5 3v18" strokeOpacity=".45" />
      <rect x="8.5" y="3" width="7" height="18" rx="1.5" />
      <path d="m10.5 10 3 4M13.5 10l-3 4" />
    </>
  ),
  headerRow: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <rect x="3" y="4" width="18" height="6" rx="2" fill="currentColor" fillOpacity=".35" stroke="none" />
      <path d="M3 10h18M3 15h18M9 10v10M15 10v10" />
    </>
  ),
  headerCol: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <rect x="3" y="4" width="6" height="16" rx="2" fill="currentColor" fillOpacity=".35" stroke="none" />
      <path d="M9 4v16M15 4v16M9 10h12M9 15h12" />
    </>
  ),
  merge: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M12 5v3M12 16v3M6 12h4M8.5 10l2 2-2 2M18 12h-4M15.5 10l-2 2 2 2" />
    </>
  ),
  split: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M12 5v14M10 12H6M7.5 10l-2 2 2 2M14 12h4M16.5 10l2 2-2 2" />
    </>
  ),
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
  valignTop: <path d="M4 3h16M12 21V8M8 11l4-4 4 4" />,
  valignMiddle: <path d="M4 12h16M12 2v6M9 5l3 3 3-3M12 22v-6M9 19l3-3 3 3" />,
  valignBottom: <path d="M4 21h16M12 3v13M8 13l4 4 4-4" />,
} satisfies Record<string, ReactElement>;
