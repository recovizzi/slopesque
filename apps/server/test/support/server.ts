// The harness of every test that runs the built server (dist/) against the real services — the tests' own database and
// Redis (services.ts), never the development ones: a server on a free port, rooms, players, intents and events. Every wait ends: a refused connection, a missing answer or a server that does
// not start fails with its reason, before the test's own timeout (vitest.config.ts) can hide it.
import { TEST_DATABASE_URL } from './services.js';
import { spawn, execFile, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { promisify } from 'node:util';
import postgres from 'postgres';
import type { Socket } from 'socket.io-client';
import { newCode, newKey } from '@slopesque/engines';
import type { Hello, RoomState } from '@slopesque/shared';
import { ask, dial, greeted, START_MS, type ConnectOptions } from './sockets.js';

export * from './sockets.js';
export { TEST_DATABASE_URL, TEST_REDIS_URL } from './services.js';

/** Whether the Postgres of `DATABASE_URL` answers (the tests that need it are skipped when it does not). */
export const dbUp = await new Promise<boolean>(res => {
  const u = new URL(TEST_DATABASE_URL);
  const s = net
    .connect(Number(u.port || 5432), u.hostname)
    .on('connect', () => {
      s.destroy();
      res(true);
    })
    .on('error', () => res(false));
});

/** A port nothing listens on, for a server of a test. */
export const freePort = () =>
  new Promise<number>((res, rej) => {
    const s = net.createServer().on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => res(port));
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
  /** `profile:set` before anything else. */
  name?: string;
  /** The room to join, and the device's last message there (`room:join`'s `after`). */
  join?: string;
  after?: number | null;
}

/** The tests' small reader of the published books (BOOKS_READER_DIR). */
export const TEST_READER_DIR = fileURLToPath(new URL('../fixtures/book-reader', import.meta.url));

export interface ServerOptions {
  /** Added to the server's environment (`CODE_ATTEMPTS_PER_MINUTE` is 1000 unless said otherwise; the published books
   *  on `http://127.0.0.1:<port>`, a second origin of the same server, with the tests' small reader). */
  env?: Record<string, string>;
}
export type Server = Awaited<ReturnType<typeof startServer>>;

/** The built server on a free port (its health answered), the database of the harness, and everything to talk to it.
 * `stop()` closes the players, the connection and the process (and waits for it to exit). */
export async function startServer({ env: extra = {} }: ServerOptions = {}) {
  const port = await freePort(),
    URL = `http://localhost:${port}`,
    BOOKS = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    PORT: String(port),
    PUBLIC_URL: URL,
    BOOKS_PUBLIC_URL: BOOKS,
    BOOKS_READER_DIR: TEST_READER_DIR,
    LOG_LEVEL: 'warn',
    CODE_ATTEMPTS_PER_MINUTE: '1000',
    ...extra,
  };
  const sockets: Socket[] = [];
  const db = postgres(TEST_DATABASE_URL, { max: 1, onnotice: () => {} });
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
    const code = o.code ?? newCode(),
      seen: string[] = [];
    const s = dial(URL, { ...o, code });
    sockets.push(s);
    s.onAny((_ev, ...args: unknown[]) => seen.push(JSON.stringify(args)));
    const hello = await greeted(s);
    if (o.name) await ask(s, 'profile:set', { name: o.name });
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

  return { URL, BOOKS, env, db, sockets, room, player, admin, restart, stop };
}
