// What each public usage keeps of a picture, a subpath of the package (`@slopesque/shared/usage-limits`, left out of the
// protocol's pinned names): the server's targets (media/formats.ts) and the drawing's export read this one table.

/** What a public usage keeps of a picture: its longest side (px) and the weight (bytes) the server aims at. One table
 *  for the server's targets (media/formats.ts) and the drawing's export, which tells what the server will lighten. */
export const USAGE_LIMITS = {
  emoji: { side: 128, maxBytes: 24_000 },
  sticker: { side: 320, maxBytes: 90_000 },
  poll: { side: 480, maxBytes: 100_000 },
  chat: { side: 800, maxBytes: 150_000 },
  proposal: { side: 800, maxBytes: 150_000 },
} as const;
