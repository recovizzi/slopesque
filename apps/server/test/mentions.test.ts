// Mentions (openspec: add-mentions), against the built server (dist/): the server keeps only the mentions it checks
// (a member of the room, « @ » and his current name at the place claimed), refuses a stranger, keeps the member's id
// across a rename, and never sends a code or its HMAC to anyone.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_MENTIONS, mentionsOf, type MessageView, type RoomState } from '@slopesque/shared';

import { ask, dbUp, nextEvent, startServer, type Player, type Server } from './support/server.js';

let srv: Server;

/** `from` sends `text` with `mentions`: the server's answer, and the message the other player received (when sent). */
async function send(from: Player, to: Player, text: string, mentions: unknown) {
  const got = nextEvent(to.s, 'message-added', e => e.message.text === text);
  const r = await ask(from.s, 'chat:send', { replyTo: null, text, mentions });
  return { r, message: r.ok ? (await got).message : null };
}

describe.skipIf(!dbUp)('mentions', () => {
  let a: Player, b: Player, c: Player, key: string;
  beforeAll(async () => {
    srv = await startServer();
    key = await srv.room();
    a = await srv.player({ name: 'Léa', join: key });
    b = await srv.player({ name: 'Hugo', join: key });
    c = await srv.player({ name: 'Zoé', join: await srv.room() }); // a player of another room
  });
  afterAll(() => srv?.stop());

  it('keeps a mention of a member, measured by the server', async () => {
    const { r, message } = await send(a, b, 'salut @Hugo !', [{ id: b.id, at: 6 }]);
    expect(r.ok).toBe(true);
    expect(mentionsOf(message!.data)).toEqual([{ id: b.id, at: 6, len: 5 }]);
  });

  it('a reply quotes the mentions that fit in its quote, a mention cut by it dropped', async () => {
    const long = `@Hugo ${'x'.repeat(190)} @Hugo`; // the second one starts at 197: cut by the quote's 200 characters
    const quoted = await send(a, b, long, [
      { id: b.id, at: 0 },
      { id: b.id, at: 197 },
    ]);
    expect(mentionsOf(quoted.message!.data)).toHaveLength(2);
    const got = nextEvent(a.s, 'message-added', e => e.message.reply?.id === quoted.message!.id);
    expect((await ask(b.s, 'chat:send', { text: 'moi ?', replyTo: quoted.message!.id, mentions: [] })).ok).toBe(true);
    const reply = (await got).message.reply!;
    expect(reply.text).toHaveLength(200);
    expect(reply.mentions).toEqual([{ id: b.id, at: 0, len: 5 }]);
    // the history sends the same quote
    const page = (await ask<RoomState>(a.s, 'room:join', { key, after: null })) as { value: RoomState };
    const again = page.value.chat.messages.find((m: MessageView) => m.reply?.id === quoted.message!.id)!;
    expect(again.reply!.mentions).toEqual([{ id: b.id, at: 0, len: 5 }]);
  });

  it('refuses a forged id and a player of another room', async () => {
    for (const id of ['00000000-0000-4000-8000-000000000000', c.id]) {
      const r = await ask(a.s, 'chat:send', { replyTo: null, text: '@Zoé tu es là ?', mentions: [{ id, at: 0 }] });
      expect(r).toEqual({ ok: false, error: "Ce joueur n'est pas dans le salon." });
    }
    expect(
      (await ask(a.s, 'chat:send', { replyTo: null, text: '@Hugo', mentions: [{ id: 'pas-un-id', at: 0 }] })).ok,
    ).toBe(false);
    const many = Array.from({ length: MAX_MENTIONS + 1 }, () => ({ id: b.id, at: 0 }));
    expect((await ask(a.s, 'chat:send', { replyTo: null, text: '@Hugo', mentions: many })).ok).toBe(false);
  });

  it('never trusts an offset: a claim that does not read the name is dropped, the message kept', async () => {
    const { r, message } = await send(a, b, 'bonjour @Hugo', [{ id: b.id, at: 0 }]);
    expect(r.ok).toBe(true);
    expect(mentionsOf(message!.data)).toEqual([]);
    expect(message!.text).toBe('bonjour @Hugo');
  });

  it('keeps the id across a rename: the room shows the new name, the old name no longer mentions him', async () => {
    const renamed = nextEvent(a.s, 'member', e => e.member.id === b.id && e.member.name === 'Hugues');
    await ask(b.s, 'profile:set', { name: 'Hugues' });
    await renamed;
    const page = await ask<RoomState>(a.s, 'room:join', { key, after: null });
    expect(page.ok).toBe(true);
    const state = (page as { value: RoomState }).value;
    const first = state.chat.messages.find((m: MessageView) => m.text === 'salut @Hugo !')!;
    expect(mentionsOf(first.data)).toEqual([{ id: b.id, at: 6, len: 5 }]);
    expect(state.members.find(m => m.id === b.id)?.name).toBe('Hugues');
    expect(mentionsOf((await send(a, b, '@Hugo ?', [{ id: b.id, at: 0 }])).message!.data)).toEqual([]);
    expect(mentionsOf((await send(a, b, '@Hugues !', [{ id: b.id, at: 0 }])).message!.data)).toEqual([
      { id: b.id, at: 0, len: 7 },
    ]);
  });

  it('sends no code and no code HMAC to anyone', async () => {
    const { db } = srv;
    const rows = await db<
      { code_hmac: string }[]
    >`select code_hmac from accounts where id in ${db([a.id, b.id, c.id])}`;
    const secrets = [a.code, b.code, c.code, ...rows.map(x => x.code_hmac)];
    expect(rows).toHaveLength(3);
    for (const p of [a, b])
      for (const payload of p.seen) for (const secret of secrets) expect(payload).not.toContain(secret);
  });
});
