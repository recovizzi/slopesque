// The Texte riche tests' share (openspec: add-richtext-app): a document posted, or refused, over the built server.
import { expect } from 'vitest';
import type { RichDoc } from '@slopesque/shared';
import { ask, nextEvent, type Player } from './server.js';

/** `from` sends `d`: the message as `to` got it. */
export async function post(from: Player, to: Player, d: RichDoc) {
  const got = nextEvent(to.s, 'message-added', e => e.message.kind === 'doc' && e.message.from === from.id);
  const r = await ask<{ id: number }>(from.s, 'doc:post', { doc: d });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  const m = (await got).message;
  expect(m.id).toBe((r as { value: { id: number } }).value.id);
  return m;
}

/** `d` sent by `pl` and refused: the server's reason. */
export async function refused(pl: Player, d: unknown) {
  const r = await ask(pl.s, 'doc:post', { doc: d });
  expect(r.ok).toBe(false);
  return (r as { error: string }).error;
}
