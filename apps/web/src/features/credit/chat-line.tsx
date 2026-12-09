// A change of social credit's line in the chat (chat/messages/lines.ts): its card.
import { registerChatLine } from '../chat/messages/lines';
import { CREDIT_LINE_CLASS, CreditCard } from './Credit';

registerChatLine('credit', {
  line: (m, c) => ({
    className: CREDIT_LINE_CLASS,
    content: <CreditCard data={m.data} members={c.members} me={c.me} />,
  }),
});
