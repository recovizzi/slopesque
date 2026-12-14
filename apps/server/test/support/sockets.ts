// Sockets for the tests that run the built server: intents and events with timeouts that name what was awaited, a
// handshake that rejects with the refusal's reason, addresses the server accepts.
import { readFileSync } from 'node:fs';
import { io, type Socket } from 'socket.io-client';
import { newCode } from '@slopesque/engines';
import { PROTOCOL_VERSION, type Ack, type Hello, type RoomEvent, type SequencedEvent } from '@slopesque/shared';

const serverPackage = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  version: string;
  slopesque?: { minExtension?: string };
};
/** The extension version the players say they run: the workspace's own (every package.json carries it). */
export const EXTENSION_VERSION = serverPackage.version;
/** The oldest extension the built server accepts: written by `pnpm release --min-extension`, else the first release. */
export const MIN_EXTENSION = serverPackage.slopesque?.minExtension ?? '0.1.0';
/** How long an intent may wait for its answer, a room event for its arrival, the server for its health: all under the
 * integration project's test timeout, so that the message comes from here. */
export const ACK_MS = 8_000,
  EVENT_MS = 10_000,
  START_MS = 25_000;
/** The console is a process of its own (the whole application started): an event awaited across it waits this long. */
export const CONSOLE_MS = 25_000;

/** An address of its own (the server trusts X-Forwarded-For under `TRUST_PROXY`; new accounts, the unread badge and the
 * download limits are counted per address). */
export const fakeIp = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join('.')}`;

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
      code: o.code ?? newCode(),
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
