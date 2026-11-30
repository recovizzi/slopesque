// « @everyone » and « @activity » (openspec: add-mentions, decision 7), against the built server (dist/): the server
// checks their place, keeps « @everyone » with no list, and freezes the participants of an « @activity » when it is
// sent — the players seated at a card table (no robot, no spectator), the members present in any other activity —,
// the author left out; an « @activity » with no participant is dropped; an edit keeps the participants frozen when sent.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import {
  mentionsMe,
  mentionsOf,
  participantsOf,
  PROTOCOL_VERSION,
  type Ack,
  type Hello,
  type MessageView,
  type RoomState,
} from '@slopesque/shared';
import { nextEvent, waitFor } from './helpers.js';

const PORT = 23186 + Number(process.env.TEST_PORT_OFFSET ?? 0),
  URL = `http://localhost:${PORT}`;
const up = await new Promise<boolean>(res => {
  const s = net
    .connect(23432, 'localhost')
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});
const env = {
  ...process.env,
  PORT: String(PORT),
  PUBLIC_URL: URL,
  LOG_LEVEL: 'warn',
  CODE_ATTEMPTS_PER_MINUTE: '1000',
  ROBOT_DELAY_MS: '5',
};
let server: ChildProcess | null = null;
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
const newRoom = () =>
  execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' }).match(
    /[A-Z0-9]{4}-[A-Z0-9]{4}/,
  )![0];

/** A player in the room `key`: his socket, his account id, his code (to come back). */
async function player(name: string, key: string, code = newCode()) {
  const s = io(URL, {
    auth: { code, protocol: PROTOCOL_VERSION, version: '0.1.0' },
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
  });
  const hello = await new Promise<Hello>(r => s.once('hello', r));
  await ask(s, 'profile:update', { name });
  const joined = await ask<RoomState>(s, 'room:join', { key, after: null });
  if (!joined.ok) throw new Error(joined.error);
  return { s, id: hello.account.id, code };
}
type Player = Awaited<ReturnType<typeof player>>;

/** `from` sends `text` claiming `mentions`: the server's answer, and the message `to` received (when sent). */
async function send(from: Player, to: Player, text: string, mentions: unknown) {
  const got = nextEvent(to.s, 'message', e => e.message.text === text);
  const r = await ask(from.s, 'chat:send', { replyTo: null, text, mentions });
  return { r, message: r.ok ? (await got).message : null };
}
const EVERYONE = [{ special: 'everyone', at: 0 }],
  ACTIVITY = [{ special: 'activity', at: 0 }];

describe.skipIf(!up)('special mentions', () => {
  let key: string, a: Player, b: Player, d: Player, away: Promise<unknown>;
  beforeAll(async () => {
    server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
    for (let i = 0; i < 50; i++) {
      try {
        if ((await fetch(`${URL}/api/health`)).ok) break;
      } catch {
        /* starting */
      }
      await new Promise(r => setTimeout(r, 200));
    }
    key = newRoom();
    a = await player('Léa', key); // the host: the room's first player
    b = await player('Hugo', key);
    d = await player('Zoé', key);
    // Zoé closes her panel: away once her 15 s of grace are over (the last test waits for it)
    away = waitFor(
      a.s,
      e => (e.type === 'member' && e.member.id === d.id && e.member.presence !== 'here') || undefined,
    );
    d.s.close();
  }, 20_000);
  afterAll(() => {
    for (const p of [a, b, d]) p?.s.close();
    server?.kill();
  });

  it('keeps « @everyone » at its place with no list: every member but the author is mentioned', async () => {
    const { r, message } = await send(a, b, '@everyone on joue ?', EVERYONE);
    expect(r.ok).toBe(true);
    expect(message!.data).toEqual({ mentions: [{ special: 'everyone', at: 0, len: 9 }] });
    for (const who of [b.id, d.id]) expect(mentionsMe(message!, who)).toBe(true);
    expect(mentionsMe(message!, a.id)).toBe(false);
  });

  it('drops a special word not at its place, refuses an unknown one, counts them in the 10', async () => {
    const { message } = await send(a, b, 'salut @everyone', EVERYONE);
    expect(mentionsOf(message!.data)).toEqual([]);
    expect(
      (await ask(a.s, 'chat:send', { replyTo: null, text: '@here', mentions: [{ special: 'here', at: 0 }] })).ok,
    ).toBe(false);
    const many = Array.from({ length: 11 }, () => EVERYONE[0]);
    expect((await ask(a.s, 'chat:send', { replyTo: null, text: '@everyone', mentions: many })).ok).toBe(false);
  });

  it('a card table: the seated players only, the author left out, frozen when sent', async () => {
    expect(
      (await ask(a.s, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tdc', players: null } })).ok,
    ).toBe(true);
    expect((await ask(a.s, 'cards:players', { game: 'tdc', players: 3 })).ok).toBe(true);
    const seated = waitFor(a.s, e => (e.type === 'cards' && e.cards.seats.some(s => s.user === b.id)) || undefined);
    expect(await ask(b.s, 'table:join')).toMatchObject({ ok: true, value: 'ok' });
    await seated;
    // Léa watches (not seated): her « @activity » mentions Hugo, seated, not the robots nor herself
    const sent = await send(a, b, '@activity à vous', ACTIVITY);
    expect(sent.message!.data).toEqual({
      mentions: [{ special: 'activity', at: 0, len: 9 }],
      participants: [b.id],
    });
    expect(mentionsMe(sent.message!, b.id)).toBe(true);
    expect(mentionsMe(sent.message!, d.id)).toBe(false);
    // Hugo is the only one seated: his own « @activity » has no participant, dropped (the text stays)
    const alone = await send(b, a, '@activity seul', ACTIVITY);
    expect(alone.r.ok).toBe(true);
    expect(alone.message!.data ?? null).toBeNull();
    // Hugo leaves the table, Léa sits: the message sent before still mentions Hugo only
    expect((await ask(b.s, 'table:leave')).ok).toBe(true);
    expect(await ask(a.s, 'table:join')).toMatchObject({ ok: true, value: 'ok' });
    const page = (await ask<RoomState>(b.s, 'room:join', { key, after: null })) as { value: RoomState };
    const kept = page.value.chat.messages.find((m: MessageView) => m.id === sent.message!.id)!;
    expect(participantsOf(kept.data)).toEqual([b.id]);
    expect((await ask(a.s, 'table:leave')).ok).toBe(true);
  }, 20_000);

  it('a community activity: the members present when sent, frozen across comings and goings', async () => {
    expect((await ask(a.s, 'activity:choose', { choice: { activity: 'disk', mode: 'amphi' } })).ok).toBe(true);
    await away; // Zoé's grace is over: she is away
    const sent = await send(a, b, '@activity votez', ACTIVITY);
    expect(participantsOf(sent.message!.data)).toEqual([b.id]);
    // Zoé opens her panel again: the message still doesn't mention her, and still mentions Hugo
    d = await player('Zoé', key, d.code);
    const page = (await ask<RoomState>(d.s, 'room:join', { key, after: null })) as { value: RoomState };
    const kept = page.value.chat.messages.find((m: MessageView) => m.id === sent.message!.id)!;
    expect(mentionsMe(kept, d.id)).toBe(false);
    expect(mentionsMe(kept, b.id)).toBe(true);
    // Léa edits it (openspec: add-message-edit): its participants stay those frozen when it was sent, Zoé still out
    const edited = nextEvent(b.s, 'message-edited', e => e.message.id === sent.message!.id);
    expect(
      (
        await ask(a.s, 'chat:edit', {
          removeMedia: false,
          id: sent.message!.id,
          text: '@activity votez vite',
          mentions: ACTIVITY,
        })
      ).ok,
    ).toBe(true);
    expect(participantsOf((await edited).message.data)).toEqual([b.id]);
    // a message edited to add its first « @activity »: those present now, Zoé with them
    const plain = await send(a, b, 'votez', []);
    const added = nextEvent(b.s, 'message-edited', e => e.message.id === plain.message!.id);
    expect(
      (
        await ask(a.s, 'chat:edit', {
          removeMedia: false,
          id: plain.message!.id,
          text: '@activity votez',
          mentions: ACTIVITY,
        })
      ).ok,
    ).toBe(true);
    expect(participantsOf((await added).message.data).sort()).toEqual([b.id, d.id].sort());
  }, 30_000);
});
