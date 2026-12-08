// The conversions' queue (media/semaphore.ts): never more tasks at once than its size, the others run in the order
// they came, and a task that fails hands its place over all the same.
import { describe, expect, it } from 'vitest';
import { Semaphore } from '../../src/media/semaphore.js';

/** A task that ends when told, and says when it started. */
function gate(log: string[], name: string) {
  let open!: () => void, fail!: (e: Error) => void;
  const done = new Promise<string>((ok, ko) => {
    open = () => ok(name);
    fail = ko;
  });
  return {
    task: () => {
      log.push(name);
      return done;
    },
    open: () => open(),
    fail: (e: Error) => fail(e),
  };
}
const settle = () => new Promise(r => setTimeout(r, 0));

describe('Semaphore', () => {
  it('runs at most its size at once, the others in order', async () => {
    const s = new Semaphore(2),
      log: string[] = [];
    const g = ['a', 'b', 'c', 'd'].map(n => gate(log, n));
    const runs = g.map(x => s.run(x.task));
    await settle();
    expect([log, s.load]).toEqual([['a', 'b'], { running: 2, waiting: 2 }]);
    g[1]!.open();
    await settle();
    expect(log).toEqual(['a', 'b', 'c']);
    g[0]!.open();
    await settle();
    expect([log, s.load]).toEqual([['a', 'b', 'c', 'd'], { running: 2, waiting: 0 }]);
    g[2]!.open();
    g[3]!.open();
    expect(await Promise.all(runs)).toEqual(['a', 'b', 'c', 'd']);
    expect(s.load).toEqual({ running: 0, waiting: 0 });
  });

  it('hands the place of a task that fails to the next one', async () => {
    const s = new Semaphore(1),
      log: string[] = [];
    const [a, b] = [gate(log, 'a'), gate(log, 'b')];
    const ra = s.run(a.task),
      rb = s.run(b.task);
    await settle();
    a.fail(new Error('unreadable'));
    await expect(ra).rejects.toThrow('unreadable');
    await settle();
    expect(log).toEqual(['a', 'b']);
    b.open();
    expect(await rb).toBe('b');
    expect(s.load).toEqual({ running: 0, waiting: 0 });
  });
});
