// The small pictures of the /activity window (80 × 52): clear at a glance, the same colours in both themes (a
// picture, not the interface: its colours are its own, the `--act-*` properties of activity-picker.css).
import type { ReactNode } from 'react';

export type ArtKind = 'disk' | 'poll' | 'wheel' | 'chat' | 'cards' | 'web';

/** A playing card, tilted, with its suit in the middle. */
const Card = ({ x, angle, at, suit, color }: { x: number; angle: number; at: string; suit: string; color: string }) => (
  <g transform={`rotate(${angle} ${at})`}>
    <rect
      x={x}
      y="8"
      width="26"
      height="38"
      rx="4"
      fill="var(--act-white)"
      stroke="var(--act-ink)"
      strokeOpacity=".35"
      strokeWidth="1.5"
    />
    <text x={x + 13} y="33" fontSize="16" textAnchor="middle" fill={color}>
      {suit}
    </text>
  </g>
);

const ART: Record<ArtKind, ReactNode> = {
  disk: (
    <>
      <path
        d="M10 46A30 30 0 0 1 70 46Z"
        fill="var(--act-pale)"
        stroke="var(--act-accent)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M40 46L58 24" stroke="var(--act-amber)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="40" cy="46" r="4" fill="var(--act-accent)" />
    </>
  ),
  poll: (
    <>
      <rect x="12" y="10" width="44" height="9" rx="4.5" fill="var(--act-accent)" />
      <rect x="12" y="23" width="56" height="9" rx="4.5" fill="var(--act-green)" />
      <rect x="12" y="36" width="28" height="9" rx="4.5" fill="var(--act-red)" />
    </>
  ),
  wheel: (
    <>
      <g transform="translate(40 28)">
        <path d="M0 0L0-21A21 21 0 0 1 21 0Z" fill="var(--act-yellow)" />
        <path d="M0 0L21 0A21 21 0 0 1 0 21Z" fill="var(--act-red)" />
        <path d="M0 0L0 21A21 21 0 0 1-21 0Z" fill="var(--act-green)" />
        <path d="M0 0L-21 0A21 21 0 0 1 0-21Z" fill="var(--act-blue)" />
        <circle r="4" fill="var(--act-white)" stroke="var(--act-ink)" strokeWidth="1.5" />
      </g>
      <path d="M40 2l-5 7h10z" fill="var(--act-ink)" />
    </>
  ),
  chat: (
    <>
      <rect x="8" y="8" width="40" height="22" rx="8" fill="var(--act-accent)" />
      <path d="M16 30l-4 7 11-7z" fill="var(--act-accent)" />
      <rect
        x="32"
        y="22"
        width="40"
        height="20"
        rx="8"
        fill="var(--act-pale)"
        stroke="var(--act-accent)"
        strokeWidth="2"
      />
      <path
        d="M62 42l5 6-11-6z"
        fill="var(--act-pale)"
        stroke="var(--act-accent)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </>
  ),
  cards: (
    <>
      <Card x={18} angle={-12} at="34 28" suit="♠" color="var(--act-ink)" />
      <Card x={36} angle={10} at="48 28" suit="♥" color="var(--act-heart)" />
    </>
  ),
  web: (
    <>
      <rect x="8" y="6" width="64" height="40" rx="5" fill="var(--act-web-dark)" />
      <rect x="8" y="6" width="64" height="9" rx="4" fill="var(--act-web-light)" />
      <circle cx="14" cy="10.5" r="1.8" fill="var(--act-white)" />
      <circle cx="20" cy="10.5" r="1.8" fill="var(--act-white)" />
      <path d="M34 22v16l13-8z" fill="var(--act-yellow)" />
    </>
  ),
};

export const ActivityArt = ({ kind }: { kind: ArtKind }) => (
  <svg className="act-art" viewBox="0 0 80 52" aria-hidden="true">
    {ART[kind]}
  </svg>
);
