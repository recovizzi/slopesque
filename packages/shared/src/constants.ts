// Values shared by the server, the app and the extension. Durations in milliseconds unless said otherwise.

/** The WebSocket protocol's version: a client with another one is refused (an older one: « Mets l'extension à jour »;
 *  a newer one: « Le serveur n'est pas encore à jour »). Nothing is kept for an older one (openspec: update-protocol-v2,
 *  decision 8). 2: the published 0.1.0's compromises dropped (required mentions, every message field always present).
 *  3: a published book's card in the chat (a message of kind `book`; add-book-app).
 *  Can an extension already installed still work right with the new server?
 *  - No → raise it: a field removed, renamed or now required in what the server reads (an intent's body, the
 *    handshake) — a field added to an intent and always sent is one, never made optional to spare old extensions;
 *    a changed meaning or type; an intent or a value the server now refuses; an event or a field the extension reads
 *    removed or changed; a new value of a closed set it reads and couldn't show (an activity, an event type).
 *  - Yes → leave it: a new event, field or intent it ignores or doesn't use; an optional server capability; a
 *    server-only fix. No new minimum then: `pnpm release`'s guard reacts to this value only (tools/release-guard.mjs). */
export const PROTOCOL_VERSION = 3;

/** Room keys and drawn user codes: no I, L, O, 0 or 1 (they look alike). Defined by the engines (which depend on no
 *  other package of the repository), re-exported here for the server and the app. */
export { KEY_ALPHABET } from '@slopesque/engines';

/** Where the extension's latest release is downloaded: the server's own page, the panel opened as a web page, the
 *  page of an extension too old when the server names no address of its own (EXTENSION_DOWNLOAD_URL's default). */
export const RELEASES_URL = 'https://github.com/recovizzi/slopesque/releases/latest';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** What is kept, and how long (openspec: data-retention). */
export const RETENTION = {
  messages: 30 * DAY,
  proposals: 30 * DAY,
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
  activeMs: 7 * DAY, // away for longer: not an active member any more (not expected to answer a poll)
} as const;

/** Sending limits per account (openspec: realtime-sync). */
export const LIMITS = {
  messages: { count: 10, perMs: 10_000 },
  reactions: { count: 20, perMs: 10_000 },
  uploads: { count: 30, perMs: MINUTE }, // the 22 trumps of the Tarot imported at once
  effects: { count: 6, perMs: 10_000 }, // /effet
  polls: { count: 5, perMs: MINUTE }, // polls posted in the chat (openspec: add-poll-app)
  proposals: { count: 6, perMs: 10 * MINUTE }, // propositions posted or edited (openspec: add-proposals-app)
  joins: { count: 20, perMs: MINUTE }, // rooms entered (a key guessed)
  gifs: { count: 40, perMs: MINUTE }, // GIF pages (the providers' quotas)
  codeAttempts: { count: 10, perMs: MINUTE }, // unknown codes, per IP
  codeResume: { tries: 3, lockMs: 5 * MINUTE }, // « Reprendre un compte »: 3 unknown codes, then 5 min to wait (per IP)
  codeResumeAlone: 3 * MINUTE, // … without Redis: 3 min after each unknown code
  unread: { count: 10, perMs: MINUTE }, // the icon's badge (POST /api/unread), per account: each browser asks once a minute
  unreadIp: { count: 60, perMs: MINUTE }, // … per IP, whatever the code (friends behind one address)
  downloads: { count: 30, perMs: MINUTE }, // GET /media/:id/download, per IP (a PNG or a GIF is converted on the way)
  bookNames: { count: 30, perMs: MINUTE }, // book:check-name, per account (add-book-app)
  bookPublish: { count: 10, perMs: HOUR }, // book:get-ticket, per account: a publication is a rare act
  bookViews: { count: 120, perMs: MINUTE }, // a published book's page and manifest, per IP (its files are not counted)
  gifFrames: 60, // a download as GIF: an animation of this many pictures at most (≈ 50–80 ms each to convert)
  maxUploadBytes: 50 * 1024 * 1024, // not a limit on pixels (any size is compressed, the panel reduces first): a guard
  chatPage: 50, // a join (or a scroll to the top) loads 50 messages
  chatRefresh: 30, // a join with the device's messages: its last 30 refreshed (reactions, votes)
} as const;

/** An animated PNG of more pictures is refused by the server (read picture by picture: fix-apng, design.md); Dessin
 *  does not offer an APNG download past it (add-draw-app, décision 41). */
export const APNG_MAX_FRAMES = 1000;

/** A room's library (openspec: add-stickers-app): this many stickers and custom emoji at most; one more is refused. */
export const LIBRARY_LIMITS = { stickers: 60, emoji: 100 } as const;

/** Storage room (openspec: data-retention, Place disponible). */
export const STORAGE = { warnRatio: 0.9, refuseRatio: 0.98 } as const;

/** The favourite GIFs an account keeps (the server refuses more, the panel keeps the most recent ones). */
export const GIF_FAVORITES_MAX = 200;
