// The one queue of renders (spec T-155) and the pictures in memory (T-150): one at a time, the most urgent first, the
// same render asked twice done once, a dropped one rejected, idle told when empty; the memory within its budget.
import { describe, expect, it } from 'vitest';
import { MemoryRenders } from './memory';
import { Dropped, PRIORITY, RenderQueue } from './queue';

const blob = (s: string) => new Blob([s]);
const later = () => new Promise(r => setTimeout(r, 0));

describe('the render queue', () => {
  it('renders one at a time, the most urgent first, then in the order asked; tells when it is idle', async () => {
    const order: string[] = [];
    let running = 0,
      most = 0,
      idle = 0;
    const q = new RenderQueue(() => idle++);
    const job = (id: string) => async () => {
      running++;
      most = Math.max(most, running);
      order.push(id);
      await later();
      running--;
      return blob(id);
    };
    const all = Promise.all([
      q.add('far-1', PRIORITY.far, job('far-1')),
      q.add('far-2', PRIORITY.far, job('far-2')),
      q.add('thumb', PRIORITY.thumb, job('thumb')),
      q.add('shown', PRIORITY.shown, job('shown')),
    ]);
    await all;
    expect(order).toEqual(['shown', 'far-1', 'far-2', 'thumb']);
    expect(most).toBe(1);
    expect(idle).toBe(1);
    expect(q.size).toBe(0);
  });

  it('the same render asked twice before it starts: done once (the latest), for both, at the urgent priority', async () => {
    const q = new RenderQueue();
    const runs: string[] = [];
    const first = q.add('a', PRIORITY.far, async () => (runs.push('a1'), blob('a1')));
    const other = q.add('b', PRIORITY.near, async () => (runs.push('b'), blob('b')));
    const second = q.add('a', PRIORITY.shown, async () => (runs.push('a2'), blob('a2')));
    expect(await (await first).text()).toBe('a2');
    expect(await (await second).text()).toBe('a2');
    await other;
    expect(runs).toEqual(['a2', 'b']);
  });

  it('a render dropped before it starts, or after the queue closed: rejected, never run', async () => {
    const q = new RenderQueue();
    let ran = false;
    const p = q.add('x', PRIORITY.far, async () => ((ran = true), blob('x')));
    q.drop('x');
    await expect(p).rejects.toBeInstanceOf(Dropped);
    q.close();
    await expect(q.add('y', PRIORITY.far, async () => blob('y'))).rejects.toBeInstanceOf(Dropped);
    await later();
    expect(ran).toBe(false);
  });

  it('a render made more urgent passes the others', async () => {
    const q = new RenderQueue();
    const order: string[] = [];
    const run = (id: string) => async () => (order.push(id), blob(id));
    const a = q.add('a', PRIORITY.far, run('a'));
    const b = q.add('b', PRIORITY.far, run('b'));
    q.hurry('b', PRIORITY.shown);
    await Promise.all([a, b]);
    expect(order).toEqual(['b', 'a']);
  });
});

describe('the pictures in memory', () => {
  it('keeps the last used within its budget, the oldest forgotten first', () => {
    const m = new MemoryRenders(10);
    m.put('a', blob('aaaa'));
    m.put('b', blob('bbbb'));
    expect(m.get('a')).not.toBeNull(); // a is now the last used
    m.put('c', blob('cccc'));
    expect(m.get('b')).toBeNull();
    expect(m.get('a')).not.toBeNull();
    expect(m.size).toBe(8);
    m.put('big', blob('x'.repeat(20)));
    expect(m.get('big')).not.toBeNull(); // a picture larger than the budget is still kept alone
    expect(m.get('a')).toBeNull();
    m.clear();
    expect(m.size).toBe(0);
  });
});
