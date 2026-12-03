// The icons of the sound (openspec: add-sound-player): the player's play (smaller than `play`, the 28 px filled icon of
// a video's thumbnail) and pause, the speaker at three levels (two waves; one, under 50 %; crossed out, muted). Drawn as
// the registry's (24 × 24 grid, stroked with currentColor, 2 px, round ends; play and pause filled) and merged into
// ICONS (icons.tsx). Kept apart so the registry stays short.
import type { ReactElement } from 'react';

export const MEDIA_ICONS = {
  playSm: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" strokeWidth="1.5" />,
  pause: <path d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z" fill="currentColor" strokeWidth="1" />,
  volume: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </>
  ),
  volumeLow: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    </>
  ),
  volumeOff: (
    <>
      <path d="M11 5 6 9H3v6h3l5 4z" />
      <path d="m16 9 6 6M22 9l-6 6" />
    </>
  ),
} satisfies Record<string, ReactElement>;
