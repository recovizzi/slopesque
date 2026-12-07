// The harness of every test that runs the built server (dist/) against the real services: a server on a free port,
// rooms, players, intents and events. Every wait ends: a refused connection, a missing answer or a server that does
// not start fails with its reason, before the test's own timeout (vitest.config.ts) can hide it.
import { spawn, execFile, type ChildProcess } from 'node:child_process';
import net from 'node:net';
import { promisify } from 'node:util';
import postgres from 'postgres';
import { io, type Socket } from 'socket.io-client';
import { codeStrength, newCode, newKey } from '@slopesque/engines';
import {
  PROTOCOL_VERSION,
  type Ack,
  type Hello,
  type RoomEvent,
  type RoomState,
  type SequencedEvent,
} from '@slopesque/shared';
import { loadEnv } from '../../src/config/env.js';

/** The extension version the players say they run. */
export const EXTENSION_VERSION = '0.1.0';
/** How long an intent may wait for its answer, a room event for its arrival, the server for its health: all under the
 * integration project's test timeout, so that the message comes from here. */
export const ACK_MS = 8_000,
  EVENT_MS = 10_000,
  START_MS = 25_000;

/** Whether the database `DATABASE_URL` names answers (the tests that need it are skipped when it does not). */
export const dbUp = await new Promise<boolean>(res => {
  const u = new URL(loadEnv().DATABASE_URL);
  const s = net
    .connect(Number(u.port || 5432), u.hostname)
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});

/** A code the server accepts whatever the draw (`newCode()` sometimes draws one it refuses). */
export function strongCode() {
  for (;;) {
    const c = newCode();
    if (codeStrength(c).level >= 3) return c;
  }
}

/** An address of its own (the server trusts X-Forwarded-For under `TRUST_PROXY`; new accounts, the unread badge and the
 * download limits are counted per address). */
export const fakeIp = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;

const freePort = () =>
  new Promise<number>((res, rej) => {
    const s = net.createServer().on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => res(port));
    });
  });

/** An intent and its answer. */
export const ask = async <T>(s: Socket, ev: string, body: unknown = {}, ms = ACK_MS) => {
  try {
    return (await s.timeout(ms).emitWithAck(ev, body)) as Ack<T>;
  } catch {
    throw new Error(`no answer to "${ev}" within ${ms} ms${s.connected ? '' : ' (the socket is closed)'}`);
  }
};

/** Resolves with the first room event `pick` accepts (it returns the value to resolve with, undefined to keep
 * waiting); rejects, naming `what`, after `ms` or when the socket closes. */
export const waitFor = <T>(s: Socket, pick: (e: SequencedEvent) => T | undefined, what: string, ms = EVENT_MS) =>
  new Promise<T>((res, rej) => {
    const done = () => {
      clearTimeout(timer);
      s.off('event', h);
      s.off('disconnect', gone);
    };
    const h = (e: SequencedEvent) => {
      const v = pick(e);
      if (v === undefined) return;
      done();
      res(v);
    };
    const gone = () => {
      done();
      rej(new Error(`the socket closed while waiting for ${what}`));
    };
    const timer = setTimeout(() => {
      done();
      rej(new Error(`no ${what} within ${ms} ms`));
    }, ms);
    s.on('event', h);
    s.on('disconnect', gone);
  });

/** The next `ev` socket event (not a room event), rejected after `ms`. */
export const once = <T>(s: Socket, ev: string, ms = EVENT_MS) =>
  new Promise<T>((res, rej) => {
    const timer = setTimeout(() => {
      s.off(ev, h);
      rej(new Error(`no "${ev}" within ${ms} ms`));
    }, ms);
    const h = (v: T) => {
      clearTimeout(timer);
      res(v);
    };
    s.once(ev, h);
  });

type EventOf<T extends RoomEvent['type']> = Extract<SequencedEvent, { type: T }>;
const isEvent = <T extends RoomEvent['type']>(e: SequencedEvent, type: T): e is EventOf<T> => e.type === type;

/** The first event of this type (and accepted by `f`). */
export const nextEvent = <T extends RoomEvent['type']>(
  s: Socket,
  type: T,
  f: (e: EventOf<T>) => boolean = () => true,
  ms = EVENT_MS,
) => waitFor(s, e => (isEvent(e, type) && f(e) ? e : undefined), `"${type}" event`, ms);

export interface ConnectOptions {
  code?: string;
  protocol?: number;
  /** The extension version in the handshake (null: none). */
  version?: string | null;
  /** The address the server sees (needs `TRUST_PROXY`; one of its own by default). */
  ip?: string;
}
/** The refusal of a connection: its reason and the other data the server gave. */
export type Refusal = Error & { data: { reason: string } & Record<string, string | number> };

/** A socket joined to `url`, not yet answered: `hello` or `connect_error` comes next. */
export const dial = (url: string, o: ConnectOptions = {}) =>
  io(url, {
    auth: {
      code: o.code ?? strongCode(),
      protocol: o.protocol ?? PROTOCOL_VERSION,
      ...(o.version === null ? {} : { version: o.version ?? EXTENSION_VERSION }),
    },
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: { 'x-forwarded-for': o.ip ?? fakeIp() },
  });

/** The server's answer to a handshake: `hello`, or the refusal (rejected with its reason). */
export const greeted = (s: Socket, ms = ACK_MS) =>
  new Promise<Hello>((res, rej) => {
    const timer = setTimeout(() => rej(new Error(`no hello within ${ms} ms`)), ms);
    s.once('hello', h => {
      clearTimeout(timer);
      res(h);
    });
    s.once('connect_error', e => {
      clearTimeout(timer);
      rej(new Error(`connection refused: ${(e as Partial<Refusal>).data?.reason ?? e.message}`));
    });
  });

/** The refusal `s` gets (the test expects one). */
export const refusal = (s: Socket, ms = ACK_MS) =>
  new Promise<Refusal>((res, rej) => {
    const timer = setTimeout(() => rej(new Error(`no refusal within ${ms} ms (the connection was not refused)`)), ms);
    s.once('connect_error', e => {
      clearTimeout(timer);
      res(e as Refusal);
    });
    s.once('hello', () => {
      clearTimeout(timer);
      rej(new Error('the connection was accepted, a refusal was expected'));
    });
  });

export interface Player {
  s: Socket;
  code: string;
  id: string;
  name: string;
  hello: Hello;
  /** The room as `room:join` answered (null: no room joined). */
  state: RoomState | null;
  /** The id of the room's last message when `room:join` answered (0: none, or no room joined). */
  last: number;
  /** Everything the server sent, as JSON, in order (to look for what must stay hidden). */
  seen: string[];
}
export interface PlayerOptions extends ConnectOptions {
  /** `profile:update` before anything else. */
  name?: string;
  /** The room to join, and the device's last message there (`room:join`'s `after`). */
  join?: string;
  after?: number | null;
}

export interface ServerOptions {
  /** Added to the server's environment (`CODE_ATTEMPTS_PER_MINUTE` is 1000 unless said otherwise). */
  env?: Record<string, string>;
}
export type Server = Awaited<ReturnType<typeof startServer>>;

/** The built server on a free port (its health answered), the database of the harness, and everything to talk to it.
 * `stop()` closes the players, the connection and the process (and waits for it to exit). */
export async function startServer({ env: extra = {} }: ServerOptions = {}) {
  const port = await freePort(),
    URL = `http://localhost:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    PUBLIC_URL: URL,
    LOG_LEVEL: 'warn',
    CODE_ATTEMPTS_PER_MINUTE: '1000',
    ...extra,
  };
  const sockets: Socket[] = [];
  const db = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
  let child: ChildProcess, gone: Promise<void>;
  let exited: string | null;

  /** The process started, and its health answered; any failure ends it. */
  async function launch() {
    exited = null;
    child = spawn(process.execPath, ['dist/main.js'], { env, stdio: 'inherit' });
    gone = new Promise<void>(res =>
      child.once('exit', (code, signal) => {
        exited = `exit ${code ?? signal}`;
        res();
      }),
    );
    const deadline = Date.now() + START_MS;
    for (;;) {
      if (exited) throw new Error(`the server stopped before answering (${exited}), port ${port}`);
      try {
        if ((await fetch(`${URL}/api/health`)).ok) return;
      } catch {
        /* starting */
      }
      if (Date.now() > deadline) {
        child.kill();
        await gone;
        throw new Error(`the server did not answer /api/health within ${START_MS} ms, port ${port}`);
      }
      await new Promise(r => setTimeout(r, 100));
    }
  }
  const stopProcess = async () => {
    child.kill();
    await gone;
  };
  try {
    await launch();
  } catch (e) {
    await db.end();
    throw e;
  }
  const stop = async () => {
    for (const s of sockets) s.close();
    await db.end();
    await stopProcess();
  };
  /** The server stopped and started again on the same port, the same database: what its restart does to the rooms. */
  const restart = async () => {
    await stopProcess();
    await launch();
  };

  /** A new room, as the console's `rooms:create` makes it (a fresh key, a name, no host), without starting the console. */
  async function room(name = '') {
    for (;;) {
      const key = newKey();
      const [r] = await db`insert into rooms (key, name) values (${key}, ${name}) on conflict do nothing returning key`;
      if (r) return key as string;
    }
  }

  /** A player: a new account (a strong code unless given) that answered `hello`; `name`, `join`: as said. */
  async function player(o: PlayerOptions = {}): Promise<Player> {
    const code = o.code ?? strongCode(),
      seen: string[] = [];
    const s = dial(URL, { ...o, code });
    sockets.push(s);
    s.onAny((_ev, ...args: unknown[]) => seen.push(JSON.stringify(args)));
    const hello = await greeted(s);
    if (o.name) await ask(s, 'profile:update', { name: o.name });
    let state: RoomState | null = null;
    if (o.join) {
      const j = await ask<RoomState>(s, 'room:join', { key: o.join, after: o.after ?? null });
      if (!j.ok) throw new Error(`room:join refused: ${j.error}`);
      seen.push(JSON.stringify(j));
      state = j.value;
    }
    return {
      s,
      code,
      id: hello.account.id,
      name: hello.account.name,
      hello,
      state,
      last: state?.chat.messages.at(-1)?.id ?? 0,
      seen,
    };
  }

  /** The console, as a process of its own (for what the console itself is the test of): its output, its errors included. */
  async function admin(...args: string[]) {
    try {
      const { stdout, stderr } = await promisify(execFile)(process.execPath, ['dist/admin.js', ...args], {
        env,
        encoding: 'utf8',
      });
      return `${stdout}${stderr}`;
    } catch (e) {
      const x = e as { stdout?: string; stderr?: string };
      return `${x.stdout ?? ''}${x.stderr ?? ''}`;
    }
  }

  return { URL, env, db, sockets, room, player, admin, restart, stop };
}
