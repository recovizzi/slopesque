// The whole protocol, flat: what `@slopesque/shared` exposes. Values are listed by name (the domains' own intent
// objects and `gifRef` stay internal: the runtime exports are pinned by protocol.test.ts); types are re-exported whole.
export type * from './books.js';
export type * from './cards/card.js';
export type * from './cards/coinche.js';
export type * from './cards/holdem.js';
export type * from './cards/table.js';
export type * from './cards/tarot.js';
export type * from './cards/tdc.js';
export type * from './chat.js';
export type * from './decks.js';
export type * from './disk.js';
export type * from './doc.js';
export type * from './effects.js';
export type * from './handshake.js';
export type * from './intents.js';
export type * from './palmares.js';
export type * from './poll.js';
export type * from './proposals.js';
export type * from './room.js';
export type * from './unread.js';
export type * from './wheel.js';

export { BOOK_ERRORS, BOOK_UPLOAD, bookQuotaError, bookWeightError } from './books.js';
export { COINCHE_TARGETS } from './cards/coinche.js';
export { HOLDEM_EVERY, HOLDEM_STACKS } from './cards/holdem.js';
export { CARD_DIRECTIONS, CARD_GAMES, CARD_GAME_NAMES, CARD_PLAYERS } from './cards/table.js';
export { gifRefOf } from './chat.js';
export { CARD_SHAPES, CARD_WIDTHS, DECK_LIMIT, DECK_NAME_MAX, TRUMP_CARDS, cardHeight } from './decks.js';
export { isGifUrl } from './common.js';
export { DISK_MODE_NAMES } from './disk.js';
export { EFFECT_MS, EFFECT_PARALLEL, ON_PHOTO } from './effects.js';
export { behindSide, handshakeSchema, protocolMinimum, versionBelow } from './handshake.js';
export { intents } from './intents.js';
export { SCORE_NAMES, scoreKey } from './palmares.js';
export { POLL_DURATIONS } from './poll.js';
export { PROPOSALS_PAGE, PROPOSALS_PER_ROOM, RATING_MAX } from './proposals.js';
export {
  ACTIVITY_NAMES,
  activityChoice,
  cardGameOf,
  cardsChoice,
  choiceLabel,
  resolveChoice,
  ROOM_UNKNOWN,
  sameChoice,
} from './room.js';
export { unreadQuerySchema } from './unread.js';
