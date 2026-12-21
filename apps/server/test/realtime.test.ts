// Black-box test of the built server (dist/): two players in a room, over Socket.IO.
// Needs the development services (`pnpm services:up`); skipped with a message when Postgres can't be reached.
import { newCode } from '@slopesque/engines';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { behindSide, PROTOCOL_VERSION, protocolMinimum, versionBelow, type RoomState } from '@slopesque/shared';
import {
  ask,
  EXTENSION_VERSION,
  MIN_EXTENSION,
  CONSOLE_MS,
  dbUp,
  dial,
  fakeIp,
  greeted,
  nextEvent,
  once,
  refusal,
  startServer,
  type Player,
  type Server,
} from './support/server.js';

/** The presence's grace of this file's server (PRESENCE_GRACE_MS): the product's 15 s lowered, its margins kept. */
const GRACE_MS = 4_000;

describe.skipIf(!dbUp)('realtime', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer({ env: { PRESENCE_GRACE_MS: String(GRACE_MS) } });
  });
  afterAll(() => srv?.stop());

  /** Two players in a room of their own, the first its host. */
  const pair = async () => {
    const key = await srv.room('test');
    const a = await srv.player({ join: key });
    const b = await srv.player({ join: key });
    return { key, a, b };
  };
  /** `a` sends a message, `b` replies to it and reacts to it: the ids. */
  const talk = async (a: Player, b: Player) => {
    const got = nextEvent(b.s, 'message-added');
    await ask(a.s, 'chat:send', { replyTo: null, text: 'salut, va sur example.com', mentions: [] });
    const m = (await got).message;
    const reply = nextEvent(a.s, 'message-added');
    await ask(b.s, 'chat:send', { text: 'ok', replyTo: m.id, mentions: [] });
    const r = (await reply).message;
    const reacted = nextEvent(a.s, 'reactions');
    await ask(b.s, 'chat:react', { id: m.id, emoji: '👍' });
    await reacted;
    return { m, r };
  };

  it('refuses another protocol both ways, an old extension and a code too short', async () => {
    // an older protocol from an extension the minimum accepts: the page names a version it doesn't have
    const a = dial(srv.URL, { protocol: PROTOCOL_VERSION - 1 });
    const p = (await refusal(a)).data;
    expect(p).toMatchObject({
      reason: 'protocol',
      protocol: PROTOCOL_VERSION,
      minExtension: protocolMinimum(EXTENSION_VERSION, MIN_EXTENSION),
    });
    expect(behindSide(Number(p.protocol), PROTOCOL_VERSION - 1)).toBe('extension');
    // a newer protocol: the refusal says this server's protocol and version (it is the one behind), its minimum as is
    const n = dial(srv.URL, { protocol: PROTOCOL_VERSION + 1, version: '9.0.0' });
    const q = (await refusal(n)).data;
    expect(q).toMatchObject({ reason: 'protocol', protocol: PROTOCOL_VERSION, minExtension: MIN_EXTENSION });
    expect(q.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(behindSide(Number(q.protocol), PROTOCOL_VERSION + 1)).toBe('server');
    // the published 0.2.x speaks protocol 2 (no book's card): refused, sent to a version after its own; as outdated
    // once the minimum has passed it (a release with --min-extension), by its protocol before
    const v2 = dial(srv.URL, { protocol: 2, version: '0.2.0' });
    const r2 = (await refusal(v2)).data;
    const v2Reason = versionBelow('0.2.0', MIN_EXTENSION) ? 'outdated' : 'protocol';
    expect(r2).toMatchObject({ reason: v2Reason, protocol: PROTOCOL_VERSION });
    expect(versionBelow('0.2.0', String(r2.minExtension))).toBe(true);
    const b = dial(srv.URL, { code: 'ABC' });
    expect((await refusal(b)).data.reason).toBe('code');
    // an extension older than the server accepts (or saying no version): refused, with where to update
    for (const old of ['0.0.9', null]) {
      const c = dial(srv.URL, { version: old });
      const e = (await refusal(c)).data;
      expect(e).toMatchObject({ reason: 'outdated', minExtension: MIN_EXTENSION, protocol: PROTOCOL_VERSION });
      expect(e.extensionVersion).toBe(old);
      expect(String(e.downloadUrl)).toMatch(/^https:\/\//);
    }
    for (const s of [a, n, v2, b]) s.close();
  });

  it('two players: the first hosts, the chat begins with the arrival, the other is seen', async () => {
    const key = await srv.room('test');
    const a = await srv.player(),
      b = await srv.player();
    expect(a.hello.account.name).toMatch(/^Joueur /);

    expect(((await ask(a.s, 'room:check', { key: 'ZZZZ-ZZZZ' })) as { value: string }).value).toBe('unknown');
    const ja = await ask<RoomState>(a.s, 'room:join', { key: key.toLowerCase(), after: null });
    if (!ja.ok) throw new Error(ja.error);
    expect(ja.value.host).toBe(a.id);
    expect(ja.value.chat.start).toBe('begin');
    expect(ja.value.chat.messages.at(-1)?.text).toMatch(/rejoint le salon/);

    const seen = nextEvent(a.s, 'member');
    const jb = await ask<RoomState>(b.s, 'room:join', { key, after: null });
    expect(jb.ok && jb.value.members.length).toBe(2);
    expect((await seen).type).toBe('member');
  });

  it('a message reaches the other player, a reply quotes it, a reaction reaches its author', async () => {
    const { a, b } = await pair();
    const got = nextEvent(b.s, 'message-added');
    expect((await ask(a.s, 'chat:send', { replyTo: null, text: 'salut, va sur example.com', mentions: [] })).ok).toBe(
      true,
    );
    const m = await got;
    expect(m.message.text).toBe('salut, va sur example.com');
    expect(m.message.from).toBe(a.id);

    const reply = nextEvent(a.s, 'message-added');
    await ask(b.s, 'chat:send', { text: 'ok', replyTo: m.message.id, mentions: [] });
    const r = await reply;
    expect(r.message.reply).toMatchObject({ id: m.message.id, gone: false });

    const reacted = nextEvent(a.s, 'reactions');
    await ask(b.s, 'chat:react', { id: m.message.id, emoji: '👍' });
    expect((await reacted).reactions['👍']).toHaveLength(1);
  });

  it('a join with the device’s last message: only what follows it (and the last ones kept, refreshed), not a page', async () => {
    const { key, a, b } = await pair();
    const { m, r } = await talk(a, b);
    const again = await ask<RoomState>(b.s, 'room:join', { key, after: r.id });
    expect(again.ok && again.value.chat.after).toBe(0); // fewer than 30 messages: the whole chat refreshed
    expect(again.ok && again.value.chat.messages.find(x => x.id === m.id)?.reactions['👍']).toHaveLength(1);
    const full = await ask<RoomState>(b.s, 'room:join', { key, after: null });
    expect(full.ok && full.value.chat.after).toBeNull(); // the page replaces what the device had
  });

  it('renew: the same account under a new code; the old one is refused for ever', async () => {
    const { a, b } = await pair();
    const renewed = newCode();
    expect((await ask(a.s, 'account:renew', { code: renewed })).ok).toBe(true);
    const old = dial(srv.URL, { code: a.code });
    expect((await refusal(old)).data.reason).toBe('retired');
    const back = dial(srv.URL, { code: renewed });
    expect((await greeted(back)).account.id).toBe(a.id);
    expect(
      (
        (await ask<{ exists: boolean; retired: boolean }>(b.s, 'account:check', { code: a.code, resume: false })) as {
          value: { retired: boolean };
        }
      ).value.retired,
    ).toBe(true);
    back.close();
  });

  it('sending limit: 10 messages per 10 s', async () => {
    const { a } = await pair();
    const results = [];
    for (let i = 0; i < 11; i++)
      results.push(await ask(a.s, 'chat:send', { replyTo: null, text: `m${i}`, mentions: [] }));
    expect(results.filter(x => !x.ok).map(x => !x.ok && x.error)).toContain('Doucement : trop de messages.');
  });

  it('the admin deletes the room: the players hear it', async () => {
    const { key, a } = await pair();
    const gone = once<{ key: string }>(a.s, 'room-gone', CONSOLE_MS); // the event comes from the console's process
    await srv.admin('rooms:delete', key, '--yes');
    expect((await gone).key).toBe(key);
  });

  // the grace is this server's (GRACE_MS): this one test waits for it, in real time
  it(
    'the last seen of a member is written when his grace ends (once away, not while he is back)',
    async () => {
      const room = await srv.room('seen');
      const a = await srv.player({ ip: fakeIp(), join: room });
      expect(a.state).not.toBeNull(); // joined
      const seenAt = async () =>
        (
          await srv.db<{ at: Date; joined: Date }[]>`
      select last_seen_at as at, joined_at as joined from room_members where account_id = ${a.id}`
        )[0]!;
      const joined = (await seenAt()).joined.getTime();
      await new Promise(r => setTimeout(r, 1200));
      const left = Date.now();
      a.s.close();
      await new Promise(r => setTimeout(r, GRACE_MS - 3000));
      expect((await seenAt()).at.getTime()).toBe(joined); // still in its grace: nothing written
      await new Promise(r => setTimeout(r, 4500));
      const at = (await seenAt()).at.getTime();
      expect(at).toBeGreaterThanOrEqual(left - 300); // the moment he left, not the join date
      expect(at).toBeLessThan(left + 2000);
    },
    GRACE_MS + 15_000,
  );
});
