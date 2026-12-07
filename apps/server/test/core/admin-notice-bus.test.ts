// The console's notices as the running server hears them (AdminNoticeBus): each reaches the handlers of its type, a
// malformed one or a failing handler harms nobody. A fake `sql.listen`, no Postgres.
import { describe, expect, it, vi } from 'vitest';
import { ADMIN_CHANNEL, AdminNoticeBus } from '../../src/rooms/admin-notice-bus.js';

async function bus() {
  let deliver: (payload: string) => void = () => {};
  const listen = vi.fn(async (_channel: string, on: (payload: string) => void) => {
    deliver = on;
  });
  const b = new AdminNoticeBus({ listen } as never);
  await b.onModuleInit();
  return { b, listen, deliver: (n: unknown) => deliver(typeof n === 'string' ? n : JSON.stringify(n)) };
}

describe('AdminNoticeBus', () => {
  it("listens on the console's channel and hands a notice to the handlers of its type only", async () => {
    const { b, listen, deliver } = await bus(),
      removed = vi.fn(),
      other = vi.fn();
    b.on('message-removed', removed);
    b.on('code-reset', other);
    deliver({ type: 'message-removed', roomId: 'r', id: 3 });
    expect(listen.mock.calls[0]?.[0]).toBe(ADMIN_CHANNEL);
    expect(removed).toHaveBeenCalledWith({ type: 'message-removed', roomId: 'r', id: 3 });
    expect(other).not.toHaveBeenCalled();
  });

  it('serves a handler registered after the listening started, and several of one type', async () => {
    const { b, deliver } = await bus(),
      a = vi.fn(),
      c = vi.fn();
    b.on('members-changed', a);
    b.on('members-changed', c);
    deliver({ type: 'members-changed', roomId: 'r' });
    expect([a.mock.calls.length, c.mock.calls.length]).toEqual([1, 1]);
  });

  it('ignores a malformed notice and an unknown type, and survives a handler that throws or rejects', async () => {
    const { b, deliver } = await bus(),
      after = vi.fn();
    b.on('room-deleted', () => {
      throw new Error('boom');
    });
    b.on('room-deleted', () => Promise.reject(new Error('later')));
    b.on('room-deleted', after);
    deliver('not json');
    deliver({ type: 'nothing-of-the-kind' });
    deliver({ type: 'room-deleted', key: 'ABCD-EFGH' });
    await Promise.resolve();
    expect(after).toHaveBeenCalledTimes(1);
  });
});
