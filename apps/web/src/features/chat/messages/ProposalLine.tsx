// The line of a proposition published (openspec: add-proposals-app, « Ligne de publication d'une proposition »): a line
// of the room — « Léa a publié une proposition : « titre » dans laquelle vous êtes cité @Max » —, sent by its author
// (a message of kind `proposal`), its mentions as the chat shows them. A click (Entrée, Espace) opens Propositions on
// it, in the reader.
import type { MemberView, MessageView } from '@slopesque/shared';
import { Button, RichText, Who } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { openProposal } from '../../proposals/open';
import { mentionMarks } from '../../../lib/mentions';
import { proposalDataOf } from '../../../lib/message-data';
import { Line } from './Line';

interface Props {
  m: MessageView;
  members: ReadonlyMap<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
}

export function ProposalLine({ m, members, me, custom }: Props) {
  const data = proposalDataOf(m);
  if (!data) return null;
  const who = m.from ? members.get(m.from) : undefined;
  return (
    <Line id={m.id} className="sys">
      <Button
        variant="ghost"
        size="sm"
        className="msg-proposal"
        title="Lire la proposition"
        onClick={() => openProposal(data.proposal.id)}
      >
        <span>
          {who ? <Who name={who.name} hue={who.hue} /> : <i>un ancien joueur</i>}{' '}
          <RichText text={m.text} custom={custom} links={false} mentions={mentionMarks(m, members, me)} />
        </span>
      </Button>
    </Line>
  );
}
