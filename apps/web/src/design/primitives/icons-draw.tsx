// The icons of the Dessin (openspec add-draw-app, ui-library « Icônes du Dessin »): its tools (selection, pen, brush,
// eraser, shapes, text, bucket, eyedropper, crop, blur zone, pixelate), the grid and the magnet, the layers (their
// kinds, order, mix and the four ways of combining), the colours and their effects, the animation (film, onion skin,
// frames), the ratio's lock, the fonts, and the outputs (an emoji, a sticker). Drawn as the registry's (24 × 24 grid,
// stroked with currentColor, 2 px, round ends) and merged into ICONS (icons.tsx): <Icon name="eraser" />. Kept apart
// so the registry stays short.
import type { ReactElement } from 'react';

export const DRAW_ICONS = {
  cursor: <path d="M5 3l14 7-6 2-2 6z" />,
  directSelect: (
    <>
      <path d="M4 3l12 6-5 2-2 5z" />
      <rect x="14" y="14" width="6" height="6" rx="1" />
    </>
  ),
  penTool: (
    <>
      <path d="M12 3l6 9-2.5 7h-7L6 12z" />
      <path d="M12 3v9" />
      <circle cx="12" cy="13" r="1.5" />
      <path d="M8.5 19h7v2h-7z" />
    </>
  ),
  brush: (
    <>
      <path d="M14.5 4.5l5 5L12 17l-5-5z" />
      <path d="M7 12c-2.5 0-3 2-3 3.5S3.5 19 3 20c3 1 7 .5 8-1.5.7-1.4.5-3-1-4.5" />
    </>
  ),
  eraser: (
    <>
      <path d="M8 20H20M4.5 14.5l9-9a2 2 0 0 1 2.8 0l3 3a2 2 0 0 1 0 2.8L11 20H8l-3.5-3.5a2 2 0 0 1 0-2z" />
      <path d="M9 10l6 6" />
    </>
  ),
  shapes: (
    <>
      <rect x="3" y="3" width="11" height="11" rx="1" />
      <circle cx="15" cy="15" r="6" />
    </>
  ),
  shapeRect: <rect x="3" y="6" width="18" height="12" rx="1" />,
  shapeEllipse: <ellipse cx="12" cy="12" rx="9" ry="6.5" />,
  shapeTriangle: <path d="M12 4L21 19H3z" />,
  shapePolygon: <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />,
  shapeStar: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.8 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z" />,
  shapeHeart: <path d="M12 20.5C6 16 3 12.8 3 9a4.5 4.5 0 0 1 9-1.3A4.5 4.5 0 0 1 21 9c0 3.8-3 7-9 11.5z" />,
  shapeBubble: <path d="M6 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H10l-5 4 1-4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" />,
  shapeLine: (
    <>
      <path d="M7 17L17 7" />
      <circle cx="5" cy="19" r="1.5" fill="currentColor" />
      <circle cx="19" cy="5" r="1.5" fill="currentColor" />
    </>
  ),
  shapeArrow: <path d="M5 19L19 5M9 5h10v10" />,
  textTool: <path d="M5 5h14M12 5v14M9 19h6M5 5v2M19 5v2" />,
  bucket: (
    <>
      <path d="M4.5 11l7-7 7 7-6 6a2 2 0 0 1-2.8 0L4.5 13.8a2 2 0 0 1 0-2.8z" />
      <path d="M4.5 12h14" />
      <path d="M21 15c0 0-1.5 2-1.5 3.2a1.5 1.5 0 0 0 3 0C22.5 17 21 15 21 15z" />
    </>
  ),
  eyedropper: (
    <>
      <path d="M17 3.5a2.1 2.1 0 0 1 3 3l-3 3-3-3z" />
      <path d="M14.5 7l-9 9-1.5 4 4-1.5 9-9" />
      <path d="M7.5 14.5l2 2" />
    </>
  ),
  crop: <path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14" />,
  blurArea: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <rect x="7" y="7" width="4" height="4" fill="currentColor" />
      <rect x="13" y="13" width="4" height="4" fill="currentColor" />
    </>
  ),
  pixelate: (
    <>
      <path d="M2 18C4 18 5 6 8 6s3 6 5 6" />
      <path d="M13 12v-3h3V6h3v3h3" />
      <path d="M13 12v6h9" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
    </>
  ),
  gridOff: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v3M15 3v3M3 9h3M3 15h3M18 9h3M18 15h3M9 18v3M15 18v3" />
      <path d="M7 17L17 7" />
    </>
  ),
  magnet: (
    <>
      <path d="M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3z" />
      <path d="M5 7h4M15 7h4" />
    </>
  ),
  layers: (
    <>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M3 12.5l9 5 9-5" />
      <path d="M3 17l9 5 9-5" />
    </>
  ),
  mix: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M10 6.5h2a3 3 0 0 1 3 3M10 17.5h2a3 3 0 0 0 3-3" />
      <rect x="15" y="9" width="6" height="6" rx="1" />
    </>
  ),
  union: <path d="M3 3h12v6h6v12H9v-6H3z" />,
  subtract: (
    <>
      <path d="M3 3h12v6H9v6H3z" />
      <path d="M15 9h6v12H9v-6" strokeDasharray="2 2" />
    </>
  ),
  intersect: (
    <>
      <path d="M3 3h12v6M9 15H3V3" strokeDasharray="2 2" />
      <path d="M15 9h6v12H9v-6" strokeDasharray="2 2" />
      <rect x="9" y="9" width="6" height="6" />
    </>
  ),
  exclude: (
    <>
      <path d="M3 3h12v6H9v6H3z" />
      <path d="M15 9h6v12H9v-6h6z" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M7 3v18M17 3v18M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4" />
    </>
  ),
  onion: (
    <>
      <rect x="3" y="3" width="12" height="12" rx="2" strokeDasharray="2 2" />
      <rect x="9" y="9" width="12" height="12" rx="2" />
    </>
  ),
  keyframe: <path d="M12 3l9 9-9 9-9-9z" />,
  stepBack: (
    <>
      <path d="M5 5v14" />
      <path d="M19 5v14L9 12z" />
    </>
  ),
  stepForward: (
    <>
      <path d="M19 5v14" />
      <path d="M5 5v14l10-7z" />
    </>
  ),
  reverse: <path d="M3 8h17M16 4l4 4-4 4M21 16H4M8 12l-4 4 4 4" />,
  layerUp: (
    <>
      <path d="M12 13l9 5-9 4-9-4z" />
      <path d="M12 12V3M8 7l4-4 4 4" />
    </>
  ),
  layerDown: (
    <>
      <path d="M12 2l9 4-9 5-9-5z" />
      <path d="M12 12v9M8 17l4 4 4-4" />
    </>
  ),
  toFront: (
    <>
      <rect x="3" y="3" width="11" height="11" rx="1" strokeDasharray="2 2" />
      <rect x="10" y="10" width="11" height="11" rx="1" />
    </>
  ),
  toBack: (
    <>
      <rect x="10" y="10" width="11" height="11" rx="1" strokeDasharray="2 2" />
      <rect x="3" y="3" width="11" height="11" rx="1" />
    </>
  ),
  ratioLock: (
    <>
      <path d="M21 14V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6" />
      <rect x="14" y="16" width="8" height="6" rx="1" />
      <path d="M16 16v-1.5a2 2 0 0 1 4 0V16" />
    </>
  ),
  ratioFree: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M9 15l6-6M9 12v3h3M15 12V9h-3" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M9 16h6" />
    </>
  ),
  font: (
    <>
      <path d="M2 19l6-14 6 14M4.5 14h7" />
      <path d="M21 19v-7a3 3 0 0 0-6 0M21 15.5h-4a2 2 0 1 0 0 3.5c1.5 0 4 0 4-2" />
    </>
  ),
  handwriting: (
    <>
      <path d="M3 17c3-8 5-12 7-11s-3 11-1 11 3-5 5-5 1 5 3 5 2-2 3-3" />
      <path d="M3 21h18" />
    </>
  ),
  colours: (
    <>
      <rect x="3" y="3" width="12" height="12" rx="2" />
      <rect x="9" y="9" width="12" height="12" rx="2" />
    </>
  ),
  defaultColours: (
    <>
      <rect x="3" y="3" width="11" height="11" rx="1" />
      <rect x="10" y="10" width="11" height="11" rx="1" fill="currentColor" />
    </>
  ),
  glass: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M9 8l-3 3M13 8l-7 7M17 8l-8 8" />
    </>
  ),
  blur: (
    <>
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="9" strokeDasharray="1 3.5" />
    </>
  ),
  shadow: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="1" strokeDasharray="2 2" />
      <rect x="3" y="3" width="12" height="12" rx="1" fill="none" />
    </>
  ),
  gradient: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M10 3L3 10M21 4L4 21M21 10L10 21M21 16l-5 5" />
    </>
  ),
  grain: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8" cy="8" r="0.9" fill="currentColor" />
      <circle cx="14" cy="7" r="0.9" fill="currentColor" />
      <circle cx="11" cy="12" r="0.9" fill="currentColor" />
      <circle cx="17" cy="12" r="0.9" fill="currentColor" />
      <circle cx="7" cy="16" r="0.9" fill="currentColor" />
      <circle cx="13" cy="17" r="0.9" fill="currentColor" />
    </>
  ),
  inkLayer: (
    <>
      <path d="M12 3l9 5-9 5-9-5z" />
      <path d="M8 8.5c1-1.5 2 1.5 3 0s2-1 3 0" />
      <path d="M3 13l9 5 9-5" />
      <path d="M3 17.5l9 5 9-5" />
    </>
  ),
  mask: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="12" cy="12" r="5" strokeDasharray="2.5 2.5" />
    </>
  ),
  resize: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5" />,
  emojiAdd: (
    <>
      <path d="M21 12a9 9 0 1 0-9 9" />
      <path d="M8 14s1.5 2 4 2M9 9h.01M15 9h.01" />
      <path d="M19 16v6M16 19h6" />
    </>
  ),
  stickerAdd: (
    <>
      <path d="M3 12V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6l-4 4H5a2 2 0 0 1-2-2z" />
      <path d="M15 11h-2a2 2 0 0 0-2 2v2" />
      <path d="M19 15v6M16 18h6" />
    </>
  ),
} satisfies Record<string, ReactElement>;
