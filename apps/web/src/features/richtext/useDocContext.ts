// What a document's rendering reads of the room (DocContext): its members, my id, its emoji, and of its message whether
// it is mine and who its « @activity » froze.
import { useMemo } from 'react';
import type { MemberView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import type { CustomEmoji } from '../../lib/emoji';
import type { DocContext } from './view/DocInline';

const NONE: never[] = [];

/** The room's custom emoji as the chat reads them. */
export function useCustomEmoji(): CustomEmoji[] {
  const emoji = useStore(s => s.room?.emoji ?? NONE);
  return useMemo(() => emoji.map(e => ({ name: e.name, url: e.url, by: e.by ?? '' })), [emoji]);
}

export function useDocContext(
  from: string | null,
  participants: readonly string[] = NONE,
  on: Pick<DocContext, 'onLink' | 'onPicture'> = {},
): DocContext {
  const list = useStore(s => s.room?.members ?? (NONE as MemberView[])),
    me = useStore(s => s.account?.id ?? '');
  const custom = useCustomEmoji();
  const members = useMemo(() => new Map(list.map(m => [m.id, m])), [list]);
  return { members, me, custom, mine: from === me, participants, ...on };
}
