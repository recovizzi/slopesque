// The table's look as the cards are drawn with it: the same object while it is equal (its cards are not drawn again).
import { expect, test } from 'vitest';
import type { CardsLook } from '@slopesque/shared';
import { stable } from './look';

test('the table’s look: the same object while it is equal, a new one when it changes', () => {
  const look: CardsLook = { trumps: null, back: { id: 'a', name: 'Jour' } as never, bots: null };
  expect(stable(look)).toBe(look);
  expect(stable({ ...look })).toBe(look);
  const back = { id: 'b', name: 'Nuit' } as never,
    changed = stable({ ...look, back });
  expect(changed).not.toBe(look);
  expect(changed.back).toBe(back);
  expect(stable({ ...look, back: { id: 'b', name: 'Nuit' } as never })).toBe(changed);
});
