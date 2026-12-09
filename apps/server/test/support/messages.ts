// A message's view read as one kind, its `data` typed by it (MessageDataOf): the test fails when it is of another kind.
import type { MessageKind, MessageOf, MessageView } from '@slopesque/shared';
import { expect } from 'vitest';

export function ofKind<K extends MessageKind>(m: MessageView | undefined, kind: K): MessageOf<K> {
  expect(m?.kind).toBe(kind);
  return m as MessageOf<K>;
}
