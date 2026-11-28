// ?kit: ResultsPanel, ScoreRow and HostNext — the results of a round as each activity shows them, in the card games'
// look: the roles and a robot (Trou du cul), a note, negative marks and an unsigned 0 (Tarot), the places (Hold'em),
// teams and a column (Coinche), a line under the name and a badge (Demi-disque), shares (Roulette); the host's button,
// the others' line. Static data.
import { hueColor } from '@slopesque/engines';
import { Badge, Crown, HostNext, Icon, ResultsPanel, ScoreRow } from '../../../design';
import { KitItem } from '../parts';

export const title = 'ResultsPanel, ScoreRow, HostNext';
export const order = 60;

const LEA = hueColor(222),
  TOM = hueColor(12),
  ZOE = hueColor(140),
  MAX = hueColor(280),
  ROBOT = 'var(--muted)';
const none = () => undefined;
const Bot = ({ name }: { name: string }) => (
  <>
    {`${name} `}
    <Icon name="bot" />
  </>
);

export default function Results() {
  return (
    <div className="kit-row kit-results">
      <KitItem label="rôles, robot · hôte">
        <ResultsPanel title="Manche 3" footer={<HostNext host onNext={none} />}>
          <ScoreRow color={LEA} who="Toi" badge={<Badge tone="ok">Président</Badge>} points={3} />
          <ScoreRow color={TOM} who="Tom" badge={<Badge tone="soft">Vice-président</Badge>} points={2} />
          <ScoreRow
            color={ROBOT}
            who={<Bot name="Biscotte" />}
            bot
            badge={<Badge tone="neutral">Neutre</Badge>}
            points={null}
          />
          <ScoreRow color={ZOE} who="Zoé" badge={<Badge tone="danger">Trou du cul</Badge>} points={0} />
        </ResultsPanel>
      </KitItem>
      <KitItem label="note, points négatifs, 0 sans signe · les autres">
        <ResultsPanel
          title="Léa gagne sa garde"
          note="Garde faite de 12 points, petit au bout"
          footer={<HostNext host={false} waiting="L'hôte lance la donne suivante." />}
        >
          <ScoreRow color={LEA} who="Léa" badge={<Badge>Preneur</Badge>} points={100} zero="0" />
          <ScoreRow color={TOM} who="Tom" badge={<Badge tone="neutral">Défense</Badge>} points={-50} zero="0" />
          <ScoreRow color={ZOE} who="Zoé" badge={<Badge tone="neutral">Défense</Badge>} points={-50} zero="0" />
          <ScoreRow color={MAX} who="Max" badge={<Badge tone="neutral">Défense</Badge>} points={0} zero="0" />
        </ResultsPanel>
      </KitItem>
      <KitItem label="places">
        <ResultsPanel title="Tu gagnes la partie">
          <ScoreRow rank={1} color={LEA} who="Toi" points={10} />
          <ScoreRow rank={2} color={ROBOT} who={<Bot name="Biscotte" />} bot points={null} />
          <ScoreRow rank={3} color={TOM} who="Tom" points={2} />
        </ResultsPanel>
      </KitItem>
      <KitItem label="équipes, colonne">
        <ResultsPanel title="Nous chutons 110 ♥" note="Défense : 92 points, belote comprise">
          <ScoreRow who="Nous" badge={<Badge tone="neutral">Preneurs</Badge>} extra="70 pts" points={0} />
          <ScoreRow who="Eux" badge={<Badge tone="neutral">Défense</Badge>} extra="92 pts" points={270} />
        </ResultsPanel>
      </KitItem>
      <KitItem label="ligne sous le nom, badge">
        <ResultsPanel title="« Pizza à l'ananas »">
          <ScoreRow
            color={ZOE}
            who="Zoé"
            detail="à 2 % du rayon"
            badge={<Badge tone="ok">PERFECT</Badge>}
            points={10}
          />
          <ScoreRow color={TOM} who="Tom" detail="à 18 % du rayon" points={4} />
          <ScoreRow
            color={LEA}
            who={
              <>
                {'Léa '}
                <Crown />
              </>
            }
            detail="moyenne des candidats"
            points={7}
          />
        </ResultsPanel>
      </KitItem>
      <KitItem label="parts (texte)">
        <ResultsPanel title="« Les crêpes »">
          <ScoreRow
            color={LEA}
            who={
              <>
                <Crown label="Gagnant" />
                {' Les crêpes'}
              </>
            }
            extra="×3"
            points="50 %"
          />
          <ScoreRow color={TOM} who="Les gaufres" extra="×2" points="33 %" />
          <ScoreRow color={MAX} who="Les churros" extra="×1" points="17 %" />
        </ResultsPanel>
      </KitItem>
    </div>
  );
}
