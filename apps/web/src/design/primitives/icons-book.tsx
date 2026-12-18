// The icons of Ma Petite Histoire (openspec add-book-app): the book (closed, open, cover, spine, spreads), a text page,
// the three page formats (square, portrait, landscape), the sounds (ambience, sound effect, silence, the wave), the
// code QR, and the few interface icons its screens ask for (search, settings, filters, printing, full screen, sending,
// versions, flag) and its text tools (the text's colour and the highlight — their foot left free for the colour's
// bar, IconButton's `swatch` —, justify, line height). Drawn as the registry's (24 × 24 grid, stroked with
// currentColor, 2 px, round ends) and merged into ICONS (icons.tsx).
import type { ReactElement } from 'react';

export const BOOK_ICONS = {
  book: (
    <>
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v14.5H7.5A2.5 2.5 0 0 0 5 20z" />
      <path d="M5 20a1.5 1.5 0 0 0 1.5 1H19v-3.5" />
      <path d="M12 7.2c-.8-1-2.6-.7-2.6.8 0 1.3 2.6 3 2.6 3s2.6-1.7 2.6-3c0-1.5-1.8-1.8-2.6-.8z" />
    </>
  ),
  bookOpen: (
    <>
      <path d="M2.5 5.5c3-1.2 6.3-1.1 9.5 1 3.2-2.1 6.5-2.2 9.5-1v13c-3-1.2-6.3-1.1-9.5 1-3.2-2.1-6.5-2.2-9.5-1z" />
      <path d="M12 6.5v13" />
    </>
  ),
  cover: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1.5" />
      <path d="M9 3v18M12.5 8h3.5M12.5 11.5h2.5" />
    </>
  ),
  spine: (
    <>
      <rect x="8" y="3" width="8" height="18" rx="1" />
      <path d="M8 7h8M8 17h8M12 10.5v3" />
    </>
  ),
  spreads: (
    <>
      <rect x="3" y="4" width="8" height="7" rx="1" />
      <rect x="13" y="4" width="8" height="7" rx="1" />
      <rect x="3" y="13" width="8" height="7" rx="1" />
      <rect x="13" y="13" width="8" height="7" rx="1" />
    </>
  ),
  pageText: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4" />
    </>
  ),
  formatSquare: <rect x="5" y="5" width="14" height="14" rx="1.5" />,
  formatPortrait: <rect x="6.5" y="3.5" width="11" height="17" rx="1.5" />,
  formatLandscape: <rect x="3.5" y="6.5" width="17" height="11" rx="1.5" />,
  ambience: (
    <>
      <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18.5 3v4h-4M5.5 21v-4h4" />
      <path d="M9.5 10v4M12 8.5v7M14.5 10.5v3" />
    </>
  ),
  sfx: <path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z" />,
  silence: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M4 4l16 16" />
    </>
  ),
  soundWave: <path d="M3 12h1.5M7 8.5v7M10.5 5v14M14 8v8M17.5 10v4M21 12h-.5" />,
  qr: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <path d="M14 14h2.5v2.5H14zM18.5 18.5H21M18.5 14H21M14 18.5V21" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </>
  ),
  // a toothed wheel (eight teeth): its rays drawn alone read as a sun, a theme switch
  settings: (
    <>
      <path d="M10.14 5.05L10.44 2.12L13.56 2.12L13.86 5.05A7.2 7.2 0 0 1 15.6 5.76L17.88 3.91L20.09 6.12L18.24 8.4A7.2 7.2 0 0 1 18.95 10.14L21.88 10.44L21.88 13.56L18.95 13.86A7.2 7.2 0 0 1 18.24 15.6L20.09 17.88L17.88 20.09L15.6 18.24A7.2 7.2 0 0 1 13.86 18.95L13.56 21.88L10.44 21.88L10.14 18.95A7.2 7.2 0 0 1 8.4 18.24L6.12 20.09L3.91 17.88L5.76 15.6A7.2 7.2 0 0 1 5.05 13.86L2.12 13.56L2.12 10.44L5.05 10.14A7.2 7.2 0 0 1 5.76 8.4L3.91 6.12L6.12 3.91L8.4 5.76A7.2 7.2 0 0 1 10.14 5.05Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M19 7h1M4 17h3M13 17h7" />
      <circle cx="16" cy="7" r="2.4" />
      <circle cx="10" cy="17" r="2.4" />
    </>
  ),
  filter: <path d="M4 5h16l-6.2 7.6V19l-3.6 1.6v-8z" />,
  printer: (
    <>
      <path d="M7 9V3.5h10V9" />
      <rect x="3.5" y="9" width="17" height="8" rx="1.5" />
      <path d="M7 14.5h10V21H7z" />
    </>
  ),
  fullscreen: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  upload: (
    <>
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v4.5h16V15" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.4-5.9" />
      <path d="M3.5 3.5v4h4" />
      <path d="M12 8v4.5l3 2" />
    </>
  ),
  flag: <path d="M5.5 21V4M5.5 4H17l-2.2 4L17 12H5.5" />,
  textColour: <path d="M5.5 20 12 4l6.5 16M8.2 14h7.6" />,
  highlight: (
    <>
      <path d="m9 15 6.5-11 4 2.3L13 17.5z" />
      <path d="M9 15l-1.5 3.5 3 .2 2.5-1.2" />
    </>
  ),
  alignJustify: <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />,
  lineHeight: <path d="M11 6h9M11 12h9M11 18h9M5.5 4v16M3.5 6l2-2 2 2M3.5 18l2 2 2-2" />,
} satisfies Record<string, ReactElement>;
