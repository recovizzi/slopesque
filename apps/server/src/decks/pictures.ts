// A creation's rows and the addresses of its pictures (openspec: add-decks-app): the table version (/media/:id), the
// large one (/full), an animation's first picture (/still).
import type { CardPicture, DeckCard } from '@slopesque/shared';
import type { cardDesigns } from '../db/schema.js';
import type { MediaRow } from '../media/media.service.js';

export type DesignRow = typeof cardDesigns.$inferSelect;
export interface PictureRow {
  designId: string;
  card: number;
  m: MediaRow;
}

/** A card's picture as the table draws it. */
export const tableOf = (m: MediaRow, url: (id: string) => string): CardPicture => ({
  src: url(m.id),
  still: m.stillKey ? `${url(m.id)}/still` : null,
});

/** A card of my creation (the app): its versions, whether it moves, its weight on the server. */
export const cardOf = (m: MediaRow, url: (id: string) => string): DeckCard => ({
  ...tableOf(m, url),
  mediaId: m.id,
  large: m.fullKey ? `${url(m.id)}/full` : url(m.id),
  animated: m.animated,
  bytes: m.bytes + (m.fullBytes ?? 0) + (m.stillBytes ?? 0),
});
