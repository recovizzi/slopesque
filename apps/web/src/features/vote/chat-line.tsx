// A vote's line in the chat (chat/messages/lines.ts): its card, the classes of where it stands.
import { registerChatLine } from '../chat/messages/lines';
import { VoteCard, voteLineClass } from './Vote';

registerChatLine('vote', {
  line: (m, c) => ({
    className: voteLineClass(m.data.vote),
    content: <VoteCard id={m.id} v={m.data.vote} members={c.members} me={c.me} />,
  }),
});
