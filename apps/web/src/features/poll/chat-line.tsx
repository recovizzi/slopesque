// A poll's line in the chat (chat/messages/lines.ts): its card, the classes of whether it is still open.
import { registerChatLine } from '../chat/messages/lines';
import { PollCard, pollLineClass } from './PollCard';

registerChatLine('poll', {
  line: (m, c) => ({
    className: pollLineClass(m.data.chatPoll),
    content: <PollCard id={m.id} cp={m.data.chatPoll} members={c.members} me={c.me} />,
  }),
});
