// The Tarot over the real server: a deal at 5 with robots; my hand only, the partner hidden from the others; a deal
// finished by the robots after I leave, my mark kept; the host's options (tricks shown, a trump's picture kept across a
// restart).
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import sharp from 'sharp';
import { newCode } from '@slopesque/engines';
import { PROTOCOL_VERSION, type Ack, type CardsView, type RoomState, type UploadResult } from '@slopesque/shared';
import { waitFor } from './helpers.js';

const PORT = 23192 + Number(process.env.TEST_PORT_OFFSET ?? 0),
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
let server: ChildProcess;
const ask = <T>(s: Socket, ev: string, body: unknown = {}) => s.emitWithAck(ev, body) as Promise<Ack<T>>;
const connect = async (code = newCode()) => {
  const auth = { code, protocol: PROTOCOL_VERSION, version: '0.1.0' };
  const s = io(URL, { auth, transports: ['websocket'], forceNew: true });
  await new Promise(r => s.once('hello', r));
  return s;
};
const start = async () => {
  server = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${URL}/api/health`)).ok) break;
    } catch {
      /* starting */
    }
    await new Promise(r => setTimeout(r, 200));
  }
};
/** A trump's picture uploaded (its « trump » usage): its media id. */
async function trumpPicture(s: Socket) {
  const background = { r: 123, g: 44, b: 191 };
  const body = await sharp({ create: { width: 300, height: 420, channels: 3, background } })
    .png()
    .toBuffer();
  const t = await ask<{ ticket: string; url: string }>(s, 'media:ticket', { usage: 'trump' });
  if (!t.ok) throw new Error(t.error);
  const headers = { 'x-ticket': t.value.ticket, 'content-type': 'image/png' };
  const r = (await (await fetch(t.value.url, { method: 'POST', headers, body })).json()) as UploadResult;
  if (!r.ok) throw new Error('upload failed');
  return r.value.id;
}
const cards = (s: Socket, f: (c: CardsView) => boolean) =>
  waitFor(s, e => (e.type === 'cards' && f(e.cards) ? e.cards : undefined));

describe.skipIf(!up)('Tarot', () => {
  let host: Socket,
    a: Socket,
    me = '',
    key = '';
  const hostCode = newCode();
  beforeAll(async () => {
    await start();
    const created = execFileSync(process.execPath, ['dist/admin.js', 'rooms:create'], { env, encoding: 'utf8' });
    key = created.match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)![0];
    host = await connect(hostCode);
    a = await connect();
    for (const s of [host, a]) {
      const j = await ask<RoomState>(s, 'room:join', { key, after: null });
      if (!j.ok) throw new Error(j.error);
      if (s === a) me = j.value.me;
    }
    await ask(a, 'disk:join');
    expect(
      (await ask(host, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', players: 5 } })).ok,
    ).toBe(true);
    expect((await ask(a, 'table:join')).ok).toBe(true);
  }, 20_000);
  afterAll(() => {
    host?.close();
    a?.close();
    server?.kill();
  });

  it('a deal at 5: my hand only; robots finish it after I leave; my mark kept', async () => {
    const dealt = cards(a, c => !!c.tarot);
    expect((await ask(host, 'cards:deal')).ok).toBe(true);
    const c = await dealt;
    const mine = c.seats.find(s => s.user === me)!;
    expect(c.seats).toHaveLength(5);
    expect(c.tarot!.hands[mine.id]!.every(x => x.r > 0 || x.kind === 'excuse')).toBe(true);
    expect(c.tarot!.chien.every(x => x.r === 0)).toBe(true);
    const done = cards(host, v => v.tarot?.phase === 'done' && !!v.tarot.result);
    await ask(a, 'table:leave');
    const end = await done;
    // everyone passed → a new deal after I left: that deal's seat is the robot's (no mark for me)
    expect(end.paid[mine.id]).toBe(end.tarot!.deal === c.tarot!.deal ? me : null);
    expect(Object.values(end.tarot!.result!.marks).reduce((x, y) => x + y, 0)).toBe(0);
  }, 30_000);

  it("the host sets the robots' level; at « fort » they finish a deal (with the bonuses in the result)", async () => {
    expect((await ask(a, 'cards:bots', { level: 'fort' })).ok).toBe(false); // the host only
    const set = cards(host, v => v.settings.bots === 'fort');
    expect((await ask(host, 'cards:bots', { level: 'fort' })).ok).toBe(true);
    await set;
    const done = cards(host, v => v.tarot?.phase === 'done' && !!v.tarot.result);
    expect((await ask(host, 'cards:deal')).ok).toBe(true);
    const end = await done;
    expect(end.tarot!.result).toHaveProperty('petit');
    expect(end.tarot!.result).toHaveProperty('chelem');
    expect(Object.values(end.tarot!.result!.marks).reduce((x, y) => x + y, 0)).toBe(0);
  }, 60_000);

  it("the host's options: the tricks shown or not, a trump's picture shown whatever the game and kept", async () => {
    expect((await ask(a, 'tarot:tricks', { show: false })).ok).toBe(false); // the host only
    const hidden = cards(a, v => !v.showTricks);
    expect((await ask(host, 'tarot:tricks', { show: false })).ok).toBe(true);
    await hidden;
    const id = await trumpPicture(host);
    const dressed = cards(a, v => !!v.art['7']);
    expect((await ask(host, 'tarot:art', { card: 7, mediaId: id })).ok).toBe(true);
    expect((await dressed).art['7']).toMatch(new RegExp(`/media/${id}`));
    expect(
      (await ask(host, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tdc', players: null } })).ok,
    ).toBe(true);
    const other = await ask<RoomState>(a, 'room:join', { key, after: null });
    if (!other.ok) throw new Error(other.error);
    expect(other.value.cards.art['7']).toMatch(new RegExp(`/media/${id}`)); // another game: still sent
    // a restart: the picture read back from the database (trump_art), the tricks shown again (not saved)
    host.close();
    a.close();
    server.kill();
    await new Promise(r => server.once('exit', r));
    await start();
    host = await connect(hostCode);
    const j = await ask<RoomState>(host, 'room:join', { key, after: null });
    if (!j.ok) throw new Error(j.error);
    expect(j.value.cards.art['7']).toMatch(new RegExp(`/media/${id}`));
    expect(j.value.cards.showTricks).toBe(true);
    const reset = cards(host, v => !Object.keys(v.art).length);
    expect((await ask(host, 'tarot:art-reset')).ok).toBe(true);
    await reset;
  }, 40_000);
});
