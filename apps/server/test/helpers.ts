// Shared by the tests that talk to the real server over Socket.IO.
import type { Socket } from 'socket.io-client';
import type { RoomEvent, SequencedEvent } from '@slopesque/shared';

/** Resolves with the first room event `pick` accepts (it returns the value to resolve with, undefined to keep waiting). */
export const waitFor = <T>(s: Socket, pick: (e: SequencedEvent) => T | undefined) =>
  new Promise<T>(res => {
    const h = (e: SequencedEvent) => {
      const v = pick(e);
      if (v !== undefined) {
        s.off('event', h);
        res(v);
      }
    };
    s.on('event', h);
  });

type EventOf<T extends RoomEvent['type']> = Extract<SequencedEvent, { type: T }>;
const isEvent = <T extends RoomEvent['type']>(e: SequencedEvent, type: T): e is EventOf<T> => e.type === type;

/** The first event of this type (and accepted by `f`). */
export const nextEvent = <T extends RoomEvent['type']>(
  s: Socket,
  type: T,
  f: (e: EventOf<T>) => boolean = () => true,
) => waitFor(s, e => (isEvent(e, type) && f(e) ? e : undefined));
