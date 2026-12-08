// The room's library (openspec: add-stickers-app), against the built server (dist/): an emoji renamed by another player
// — its uses rewritten in the messages (mentions moved with the text) and the reactions, the line in the chat naming
// both literally, its author and its change kept —; an emoji deleted (the text stays, a new one of that name plugs in);
// a sticker deleted (its messages detached); the limits refused, never a picture taken out; a device's join gets again
// the older messages rewritten since.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  LIBRARY_LIMITS,
  literalsOf,
  mentionsOf,
  type EmojiView,
  type MessageView,
  type StickerView,
} from '@slopesque/shared';

import { ask, dbUp, nextEvent, startServer, type Player, type Server } from './support/server.js';
import { upload } from './support/media.js';

let srv: Server;

async function addEmoji(p: Player, name: string) {
  const list = nextEvent(p.s, 'emoji', e => e.emoji.some(x => x.name === name));
  const r = await ask(p.s, 'emoji:add', { name, mediaId: (await upload(p, 'emoji')).id });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return (await list).emoji.find(x => x.name === name)!;
}
async function say(p: Player, text: string, mentions: unknown[] = []) {
  const got = nextEvent(p.s, 'message-added', e => e.message.from === p.id && e.message.text === text);
  expect((await ask(p.s, 'chat:send', { text, replyTo: null, mentions })).ok).toBe(true);
  return (await got).message;
}
const sysLine = (p: Player, start: string) =>
  nextEvent(p.s, 'message-added', e => e.message.kind === 'system' && e.message.text.startsWith(start));

describe.skipIf(!dbUp)('the room library', () => {
  const pair = async () => {
    const key = await srv.room();
    const a = await srv.player({ name: 'Léa', join: key }),
      b = await srv.player({ name: 'Tom', join: key });
    return { key, a, b };
  };
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('an emoji renamed by another player: its uses rewritten, the line literal, who changed it kept', async () => {
    const { a, b } = await pair();
    const ouf = await addEmoji(a, 'ouf');
    expect(ouf).toMatchObject({ name: 'ouf', by: a.id, updatedBy: null, updatedAt: null, w: 64, h: 48 });
    const m = await say(a, ':ouf: @Tom enfin :ouf:', [{ id: b.id, at: 6 }]);
    expect(mentionsOf(m.data)).toEqual([{ id: b.id, at: 6, len: 4 }]);
    const reacted = nextEvent(a.s, 'reactions', e => e.id === m.id);
    await ask(b.s, 'chat:react', { id: m.id, emoji: ':ouf:' });
    await reacted;

    const edited = nextEvent(a.s, 'message-edited', e => e.message.id === m.id);
    const reactions = nextEvent(a.s, 'reactions', e => e.id === m.id);
    const list = nextEvent(a.s, 'emoji', e => e.emoji.some(x => x.name === 'pfiou'));
    const line = sysLine(a, 'Tom a renommé');
    expect((await ask(b.s, 'emoji:rename', { id: ouf.id, name: 'pfiou' })).ok).toBe(true);
    const after = (await edited).message;
    expect(after.text).toBe(':pfiou: @Tom enfin :pfiou:');
    expect(mentionsOf(after.data)).toEqual([{ id: b.id, at: 8, len: 4 }]);
    expect(after.editedAt).toBeNull(); // not its author's edit: no « modifié »
    expect((await reactions).reactions).toEqual({ ':pfiou:': [b.id] });
    const renamed = (await list).emoji.find(x => x.name === 'pfiou')!;
    expect(renamed).toMatchObject({ id: ouf.id, by: a.id, updatedBy: b.id });
    expect(renamed.updatedAt).toBeGreaterThanOrEqual(renamed.at);
    const said = (await line).message;
    expect(said.text).toBe('Tom a renommé :ouf: en :pfiou:');
    expect(literalsOf(said.data).map(r => said.text.slice(r.at, r.at + r.len))).toEqual([':ouf:', ':pfiou:']);

    // renamed again: the line before keeps its literal names
    const again = nextEvent(a.s, 'message-edited', e => e.message.id === m.id);
    await ask(a.s, 'emoji:rename', { id: ouf.id, name: 'ouf' });
    expect((await again).message.text).toBe(':ouf: @Tom enfin :ouf:');
    const [kept] = await srv.db<{ text: string }[]>`select text from messages where id = ${said.id}`;
    expect(kept!.text).toBe('Tom a renommé :ouf: en :pfiou:');

    await addEmoji(a, 'gg');
    expect(await ask(b.s, 'emoji:rename', { id: ouf.id, name: 'gg' })).toEqual({
      ok: false,
      error: ':gg: existe déjà dans le salon.',
    });
    expect((await ask(b.s, 'emoji:rename', { id: ouf.id, name: 'Pas Bon' })).ok).toBe(false);
  });

  it('an emoji deleted: the line literal, the text stays, a new one of that name plugs in', async () => {
    const { a, b } = await pair();
    const ouf = await addEmoji(a, 'ouf');
    const m = await say(a, 'enfin :ouf:');
    const gone = nextEvent(a.s, 'emoji', e => !e.emoji.some(x => x.name === 'ouf'));
    const line = sysLine(a, "Tom a supprimé l'emoji");
    expect((await ask(b.s, 'emoji:remove', { id: ouf.id })).ok).toBe(true);
    await gone;
    const said = (await line).message;
    expect(said.text).toBe("Tom a supprimé l'emoji :ouf:");
    expect(literalsOf(said.data)).toEqual([{ at: 23, len: 5 }]);
    expect((await fetch(ouf.url)).status).toBe(404); // its picture deleted at once
    const [row] = await srv.db<{ text: string }[]>`select text from messages where id = ${m.id}`;
    expect(row!.text).toBe('enfin :ouf:');
    const again = await addEmoji(b, 'ouf');
    expect(again.id).not.toBe(ouf.id);
    expect((await ask(a.s, 'emoji:remove', { id: ouf.id })).ok).toBe(false); // gone already
  });

  it('a sticker deleted: gone from its messages, its picture deleted', async () => {
    const { a, b } = await pair();
    const pic = await upload(a, 'sticker');
    const sent = nextEvent(b.s, 'message-added', e => !!e.message.media);
    const st = await ask<StickerView>(a.s, 'sticker:add', { mediaId: pic.id, send: true });
    if (!st.ok) throw new Error(st.error);
    expect(st.value).toMatchObject({ by: a.id, animated: false, updatedBy: null });
    const m = (await sent).message;
    const detached = nextEvent(b.s, 'message-updated', e => e.message.id === m.id);
    expect((await ask(b.s, 'sticker:remove', { id: st.value.id })).ok).toBe(true);
    expect((await detached).message.media).toMatchObject({ kind: 'sticker', src: null });
    expect((await fetch(pic.url)).status).toBe(404);
  });

  it('a full library refuses one more, and takes nothing out', async () => {
    const { key, a } = await pair();
    const pic = await upload(a, 'sticker');
    const [room] = await srv.db<{ id: string }[]>`select id from rooms where key = ${key}`;
    for (let i = 0; i < LIBRARY_LIMITS.stickers; i++)
      await srv.db`insert into stickers (room_id, media_id) values (${room!.id}, ${pic.id})`;
    const more = await upload(a, 'sticker');
    expect(await ask(a.s, 'sticker:add', { mediaId: more.id, send: false })).toEqual({
      ok: false,
      error: 'La bibliothèque est pleine : 60 stickers sur 60. Supprime un sticker pour en ajouter un autre.',
    });
    expect(Number((await srv.db`select count(*) from stickers where room_id = ${room!.id}`)[0]!.count)).toBe(60);
    for (let i = 0; i < LIBRARY_LIMITS.emoji; i++)
      await srv.db`insert into custom_emoji (room_id, name, media_id) values (${room!.id}, ${`e${i}`}, ${pic.id})`;
    const r = await ask(a.s, 'emoji:add', { name: 'encore', mediaId: (await upload(a, 'emoji')).id });
    expect(r).toEqual({
      ok: false,
      error: 'La bibliothèque est pleine : 100 emoji sur 100. Supprime un emoji pour en ajouter un autre.',
    });
  });

  it("a device's join gets again the older messages rewritten since its last one", async () => {
    const { key, a } = await pair();
    const ouf = await addEmoji(a, 'ouf');
    const old = await say(a, 'tout au début :ouf:');
    const [room] = await srv.db<{ id: string }[]>`select id from rooms where key = ${key}`;
    // what the device had: older than LONGEST_EDIT before its last one (those within it are refreshed anyway)
    await srv.db`update messages set created_at = now() - interval '45 minutes' where room_id = ${room!.id}`;
    for (let i = 0; i < 40; i++)
      await srv.db`insert into messages (room_id, kind, text, created_at)
        values (${room!.id}, 'text', ${`m${i}`}, now() - interval '10 minutes')`;
    const [last] = await srv.db<{ id: number }[]>`select max(id)::int as id from messages where room_id = ${room!.id}`;
    const kept = await srv.player({ name: 'Ana', join: key, after: last!.id }); // as it is: the old one not refreshed
    expect(kept.state!.chat.messages.some(x => x.id === old.id)).toBe(false);
    const edited = nextEvent(a.s, 'message-edited', e => e.message.id === old.id);
    await ask(a.s, 'emoji:rename', { id: ouf.id, name: 'pfiou' });
    await edited;
    kept.s.close();
    const back = await srv.player({ name: 'Ana', join: key, after: last!.id }); // another account, the same device's last message
    const got: MessageView | undefined = back.state!.chat.messages.find(x => x.id === old.id);
    expect(got?.text).toBe('tout au début :pfiou:');
    expect(back.state!.chat.after).not.toBeNull();
    expect(got!.id).toBeLessThanOrEqual(back.state!.chat.after!);
    const emoji: EmojiView[] = back.state!.emoji;
    expect(emoji.map(e => e.name)).toEqual(['pfiou']);
  });
});
