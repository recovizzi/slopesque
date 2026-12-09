// The line of a proposition published (openspec: add-proposals-app, « Ligne de publication d'une proposition »): a line
// of the room in the chat (chat/messages/lines.ts) — « Léa a publié une proposition : « titre » dans laquelle vous êtes
// cité @Max » —, sent by its author (a message of kind `proposal`), its mentions as the chat shows them. A click
// (Entrée, Espace) opens Propositions on it, in the reader. Without what opens it: the chat's own line of the room.
import type { MessageView, ProposalMessageData } from '@slopesque/shared';
import { Button, RichText, Who } from '../../design';
import { mentionMarks } from '../../lib/mentions';
import { proposalDataOf } from '../../lib/message-data';
import { registerChatLine, type LineContext } from '../chat/messages/lines';
import { openProposal } from './open';

registerChatLine('proposal', {
  line: (m, c) => {
    const data = proposalDataOf(m);
    return data && { room: true, content: <ProposalLine m={m} data={data} c={c} /> };
  },
});

function ProposalLine({ m, data, c }: { m: MessageView; data: ProposalMessageData; c: LineContext }) {
  const who = m.from ? c.members.get(m.from) : undefined;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="msg-proposal"
      title="Lire la proposition"
      onClick={() => openProposal(data.proposal.id)}
    >
      <span>
        {who ? <Who name={who.name} hue={who.hue} /> : <i>un ancien joueur</i>}{' '}
        <RichText text={m.text} custom={c.custom} links={false} mentions={mentionMarks(m, c.members, c.me)} />
      </span>
    </Button>
  );
}
