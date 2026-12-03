// The chat kept on this device (openspec: chat-activity, Chargement du chat): the panel is created again on every page
// and every opening, so the room's last messages are kept here and a join only asks for what came after them (with a
// refresh of the last ones). What was loaded is never dropped while the panel lives; the device keeps the 300 last.
// Kept under the protocol's version (openspec: update-protocol-v2): a chat another version wrote may have another shape,
// so it is never read, and dropped from the device.
import { gifRefOf, PROTOCOL_VERSION, RETENTION, type ChatPage, type MessageView } from '@slopesque/shared';

const KEEP = 300;
const ANY = 'slp-chat:',
  PREFIX = `${ANY}v${PROTOCOL_VERSION}:`;
const keyOf = (server: string, room: string, me: string) => `${PREFIX}${server}|${room}|${me}`;

/** The chats another protocol's version kept on this device, dropped. */
function dropOthers() {
  const others: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(ANY) && !k.startsWith(PREFIX)) others.push(k);
  }
  for (const k of others) localStorage.removeItem(k);
}

/** A page from the server merged into what the device has: `since` (only what follows it is new; the older messages
 *  the server rewrote come too, in place of ours), a page that overlaps what we have (the older ones kept), or a page
 *  after a gap (it replaces everything). The chat merged is whole (`since` null). */
export function mergeChat(had: ChatPage | null, page: ChatPage): ChatPage {
  const old = had?.messages ?? [];
  if (page.since != null && had) {
    // the older ones the server rewrote since (an emoji renamed, a sticker deleted) replace ours
    const since = page.since,
      again = new Map(page.messages.filter(m => m.id <= since).map(m => [m.id, m]));
    return {
      messages: [
        ...old.filter(m => m.id <= since).map(m => again.get(m.id) ?? m),
        ...page.messages.filter(m => m.id > since),
      ],
      hasMore: had.hasMore,
      start: had.start,
      since: null,
    };
  }
  const first = page.messages[0],
    last = old.at(-1);
  if (had && first && last && first.id <= last.id)
    return {
      messages: [...old.filter(m => m.id < first.id), ...page.messages],
      hasMore: had.hasMore,
      start: had.start,
      since: null,
    };
  return { messages: page.messages, hasMore: page.hasMore, start: page.start, since: null };
}

export function loadChat(server: string, room: string, me: string): ChatPage | null {
  try {
    dropOthers();
    const raw = localStorage.getItem(keyOf(server, room, me));
    if (!raw) return null;
    const c = JSON.parse(raw) as ChatPage,
      limit = Date.now() - RETENTION.messages;
    const messages = c.messages.filter(m => m.at > limit).map(kept); // the server deleted these (30 days)
    return messages.length ? { ...c, messages, since: null } : null; // kept whole (never a `since`)
  } catch {
    return null;
  }
}

/** A message kept before its picture had `full`, `animated` and `frames`, its GIF `original` (openspec
 *  update-image-formats, add-image-viewer): null, animated for a GIF only, its pictures unknown (0: a GIF; else the
 *  least it may have — the server counts them at a download). */
const kept = (m: MessageView): MessageView =>
  m.media
    ? {
        ...m,
        media: {
          ...m.media,
          full: m.media.full ?? null,
          animated: m.media.animated ?? m.media.kind === 'gif',
          frames: m.media.frames ?? (m.media.kind === 'gif' ? 0 : m.media.animated ? 2 : 1),
          gif: m.media.gif && gifRefOf(m.media.gif),
        },
      }
    : m;

export function saveChat(server: string, room: string, me: string, c: ChatPage) {
  const messages: MessageView[] = c.messages.slice(-KEEP);
  try {
    localStorage.setItem(
      keyOf(server, room, me),
      JSON.stringify({
        messages,
        hasMore: c.hasMore || messages.length < c.messages.length,
        start: messages.length < c.messages.length ? null : c.start,
      }),
    );
  } catch {
    /* full or refused: the next join loads a page */
  }
}
