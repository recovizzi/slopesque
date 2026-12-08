// What a document's rendering reads of the room (DocContext): its members, my id, its emoji, and of its message whether
// it is mine and who its « @activity » froze.
import { usePlayers } from '../../app/players';
import { useCustomEmoji } from '../../app/session';
import type { DocContext } from './view/DocInline';

const NONE: never[] = [];

export function useDocContext(
  from: string | null,
  participants: readonly string[] = NONE,
  on: Pick<DocContext, 'onLink' | 'onPicture'> = {},
): DocContext {
  const { members, me } = usePlayers();
  const custom = useCustomEmoji();
  return { members, me, custom, mine: from === me, participants, ...on };
}
