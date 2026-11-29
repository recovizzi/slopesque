// Values shared by the server, the app and the extension. Durations in milliseconds unless said otherwise.

/** The WebSocket protocol's version: a client with another one is asked to update the extension. Raised whenever an
 *  installed extension can't follow a change (nothing is kept for an older one; openspec: update-protocol-v2). 2: the
 *  published 0.1.0's compromises dropped (required mentions, every message field always present). */
export const PROTOCOL_VERSION = 2;

/** Room keys and drawn user codes: no I, L, O, 0 or 1 (they look alike). Defined by the engines (which depend on no
 *  other package of the repository), re-exported here for the server and the app. */
export { KEY_ALPHABET } from '@slopesque/engines';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** What is kept, and how long (openspec: data-retention). */
export const RETENTION = {
  messages: 30 * DAY,
  chatImages: 7 * DAY,
  linkPreviews: 7 * DAY,
  gifSearch: HOUR,
  gifTrending: 15 * MINUTE,
  failedLookup: 5 * MINUTE,
} as const;

/** Presence (openspec: realtime-sync, game-session). */
export const PRESENCE = {
  graceMs: 15_000, // no connection for this long: away
  goneMs: 5 * MINUTE, // away this long: /hote gives the host's role
  hiddenTabMs: 30_000, // a hidden tab disconnects after this
} as const;

/** Sending limits per account (openspec: realtime-sync). */
export const LIMITS = {
  messages: { count: 10, perMs: 10_000 },
  reactions: { count: 20, perMs: 10_000 },
  uploads: { count: 30, perMs: MINUTE }, // the 22 trumps of the Tarot imported at once
  effects: { count: 6, perMs: 10_000 }, // /effet
  joins: { count: 20, perMs: MINUTE }, // rooms entered (a key guessed)
  gifs: { count: 40, perMs: MINUTE }, // GIF pages (the providers' quotas)
  codeAttempts: { count: 10, perMs: MINUTE }, // unknown codes, per IP
  codeResume: { tries: 3, lockMs: 5 * MINUTE }, // « Reprendre un compte »: 3 unknown codes, then 5 min to wait (per IP)
  codeResumeAlone: 3 * MINUTE, // … without Redis: 3 min after each unknown code
  unread: { count: 10, perMs: MINUTE }, // the icon's badge (POST /api/unread), per account: each browser asks once a minute
  unreadIp: { count: 60, perMs: MINUTE }, // … per IP, whatever the code (friends behind one address)
  maxUploadBytes: 200 * 1024 * 1024, // not a limit on pictures (any size is compressed), a guard against non-images
  chatPage: 50, // a join (or a scroll to the top) loads 50 messages
  chatRefresh: 30, // a join with the device's messages: its last 30 refreshed (reactions, votes)
} as const;

/** Storage room (openspec: data-retention, Place disponible). */
export const STORAGE = { warnRatio: 0.9, refuseRatio: 0.98 } as const;
