// The message being written in the chat, kept on this device (openspec: panel-persistence, Brouillon du chat gardé):
// the chat moves between the left drawer and the stage, and the panel is created again on every opening, so its field
// starts again from here. One per server, room and player; never sent anywhere; dropped a day after its last change.
import { DAY } from '@slopesque/shared';

const PREFIX = 'slp-draft:';
export const DRAFT_KEEP_MS = DAY;
const keyOf = (server: string, room: string, me: string) => `${PREFIX}${server}|${room}|${me}`;

interface Kept {
  text: string;
  at: number; // its last change
}

const fresh = (raw: string | null, now: number): Kept | null => {
  try {
    const k = JSON.parse(raw ?? 'null') as Kept | null;
    return k && typeof k.text === 'string' && typeof k.at === 'number' && now - k.at < DRAFT_KEEP_MS && k.text
      ? k
      : null;
  } catch {
    return null;
  }
};

/** The draft of this room ('' when none, or too old); the drafts past their day are dropped from the device. */
export function loadDraft(server: string, room: string, me: string): string {
  try {
    const now = Date.now(),
      old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX) && !fresh(localStorage.getItem(k), now)) old.push(k);
    }
    for (const k of old) localStorage.removeItem(k);
    return fresh(localStorage.getItem(keyOf(server, room, me)), now)?.text ?? '';
  } catch {
    return ''; // storage refused (private mode): no draft kept
  }
}

/** The draft as it is now: kept (its day starts again), or removed when empty. */
export function saveDraft(server: string, room: string, me: string, text: string) {
  try {
    const key = keyOf(server, room, me);
    if (text) localStorage.setItem(key, JSON.stringify({ text, at: Date.now() } satisfies Kept));
    else localStorage.removeItem(key);
  } catch {
    /* full or refused: the field works without it */
  }
}
