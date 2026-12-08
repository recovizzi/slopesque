// A gesture holding the canvas (hold.ts): during a transform what would end it waits — the latest of each kind —, and
// runs once the release is handled, the mode first, then the document, then the selection; what is asked after the
// transform (its own step shown) supersedes what waited. Without a transform, everything at once.
import { describe, expect, test } from 'vitest';
import { GestureHold } from './hold';

const settle = () => new Promise<void>(r => queueMicrotask(r));

function held() {
  let transforming = false;
  const done: string[] = [];
  const hold = new GestureHold(() => transforming);
  const ask = (kind: 'mode' | 'show' | 'select', what: string) => hold.run(kind, () => done.push(what));
  return { hold, ask, done, set: (on: boolean) => (transforming = on) };
}

describe('a gesture holding the canvas', () => {
  test('no transform: at once', () => {
    const h = held();
    h.ask('show', 'doc 1');
    h.ask('select', 'a');
    expect(h.done).toEqual(['doc 1', 'a']);
  });

  test('a document shown during a drag (a picture decoded, a save) waits for the release; the latest of each kind', async () => {
    const h = held();
    h.set(true);
    h.ask('select', 'a');
    h.ask('show', 'doc 1');
    h.ask('show', 'doc 2');
    h.ask('mode', 'pointer');
    expect(h.done).toEqual([]); // the drag goes on
    h.set(false);
    h.hold.release();
    expect(h.done).toEqual([]); // after what Fabric queued for the release
    await settle();
    expect(h.done).toEqual(['pointer', 'doc 2', 'a']);
  });

  test('the transform’s own step, shown first, supersedes the document that waited', async () => {
    const h = held();
    h.set(true);
    h.ask('show', 'before the move');
    h.set(false);
    h.hold.release();
    h.ask('show', 'the move'); // the transform reported (Fabric's microtask), its step shown
    await settle();
    expect(h.done).toEqual(['the move']);
  });

  test('a release with nothing waiting does nothing; a new press holds again', async () => {
    const h = held();
    h.hold.release();
    await settle();
    expect(h.done).toEqual([]);
    h.set(true);
    h.ask('show', 'doc');
    h.hold.release(); // still transforming at the microtask (a new press): kept
    await settle();
    expect(h.done).toEqual([]);
    h.set(false);
    h.hold.release();
    await settle();
    expect(h.done).toEqual(['doc']);
  });
});
