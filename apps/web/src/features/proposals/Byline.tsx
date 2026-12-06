// A proposition's author as its card and its reader name him: his avatar and his name in his colour (« Toi » for me),
// or « un ancien joueur » (an account gone, or no longer in the room).
import type { MemberView } from '@slopesque/shared';
import { Avatar, Who } from '../../design';
import { authorName, WORDS } from './model';

interface Props {
  author: string | null;
  me: string;
  members: ReadonlyMap<string, MemberView>;
  /** The avatar goes before the name. */
  avatar?: boolean;
}

export function Byline({ author, me, members, avatar = true }: Props) {
  const who = author ? members.get(author) : undefined,
    name = authorName(author, me, members);
  return (
    <>
      {avatar && <Avatar name={who?.name ?? '?'} hue={who?.hue ?? 0} size="xs" />}
      {name && who ? <Who name={name} hue={who.hue} /> : <i className="proposal-gone">{WORDS.former}</i>}
    </>
  );
}
