// What the extension icon's badge counts from (openspec add-unread-badge, « Bulle de l'icône »): the room open in the
// panel and the last message it showed there, kept in chrome.storage.local (`slp-seen`) while the panel is open and
// visible. The service worker counts the players' messages after it (POST /api/unread) and empties the badge as soon
// as it changes: opening the panel clears the badge. Nothing outside the extension (a page has no icon).
import { STORAGE_KEYS } from '@slopesque/shared';

const KEY = STORAGE_KEYS.seen;

/** What the service worker reads: the room's key, the last message id seen in it. */
export interface IconSeen {
  room: string;
  id: number;
}

let written = ''; // this panel's last write: the same mark is not written again

/** The panel shows the room `room` up to the message `id`. */
export function markIconSeen(room: string, id: number) {
  const mark = `${room}#${id}`;
  if (mark === written || typeof chrome === 'undefined' || !chrome.storage?.local) return;
  written = mark;
  const seen: IconSeen = { room, id };
  chrome.storage.local.set({ [KEY]: seen }).catch(() => {
    written = ''; // tried again with the next message
  });
}
