// What the Stickers et emoji app asks the server (openspec add-stickers-app): a sticker or an emoji sent to the chat at
// once, an emoji written into the chat's field, renamed, a picture deleted, the review list's pictures added one by one.
// What fails is said in a Toast (fail), or returned to be said in place (a name refused under its field).
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { insertInChat } from '../chat/insert';
import { addEmoji, addSticker } from './library';
import type { Pending } from './model';
import type { LibraryTab } from './open';

const done = (r: { ok: true } | { ok: false; error: string }, said: string) => {
  const st = useStore.getState();
  if (r.ok) st.toast(said, 'ok');
  else st.fail(r.error);
  return r.ok;
};

export async function sendSticker(id: string) {
  return done(await request('chat:send-sticker', { id, text: '', replyTo: null, mentions: [] }), 'Sticker envoyé');
}

export async function sendEmoji(name: string) {
  return done(await request('chat:send', { text: `:${name}:`, replyTo: null, mentions: [] }), 'Emoji envoyé');
}

/** `:name: ` at the caret of the chat's field, the chat shown. */
export const insertEmoji = (name: string) => insertInChat(`:${name}: `);

/** The emoji renamed for the whole room: the server's refusal, or null. */
export async function renameEmoji(id: string, name: string) {
  const r = await request('emoji:rename', { id, name });
  return r.ok ? null : r.error;
}

export async function removeItem(tab: LibraryTab, id: string) {
  const r = await request(tab === 'emoji' ? 'emoji:remove' : 'sticker:remove', { id });
  return done(r, tab === 'emoji' ? 'Emoji supprimé' : 'Sticker supprimé');
}

/** A file of the review list added to the library (a sticker sent to the chat too, if asked): the error, or null. */
export async function addPending(p: Pending): Promise<string | null> {
  const r = p.kind === 'emoji' ? await addEmoji(p.file, p.name) : await addSticker(p.file, p.send);
  return r.ok ? null : r.error;
}
