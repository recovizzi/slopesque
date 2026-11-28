// ?kit: ResultsPanel, ScoreRow, ResultSteps and HostNext — the results of a round as each activity shows them, in the
// card games' look: the outcome and the roles, a robot (Trou du cul); the outcome toned, negative marks and an unsigned
// 0, the breakdown in steps and the computation opened (Tarot); the places (Hold'em); teams, their players, a fall
// and a note, the computation closed (Coinche); a line under the name and a badge (Demi-disque), shares (Roulette);
// the host's button, the others' line. Static data.
import { hueColor } from '@slopesque/engines';
import { Badge, Crown, HostNext, Icon, ResultsPanel, ResultSteps, ScoreRow } from '../../../design';
import { KitItem } from '../parts';

export const title = 'ResultsPanel, ScoreRow, HostNext';
export const order = 60;

const LEA = hueColor(222),
  TOM = hueColor(12),
  ZOE = hueColor(140),
  MAX = hueColor(280),
  ROBOT = 'var(--muted)';
const none = () => undefined;
const STEPS = [
  { label: 'Contrat', value: 'Garde (× 2)' },
  { label: 'À faire', value: '41 points (2 bouts)' },
  { label: 'Faits', value: '53 points' },
];
const COUNT = [
  { label: 'Prime du contrat', value: '+25' },
  { label: 'Écart au contrat', value: '+12' },
  { label: 'Petit au bout (preneur)', value: '+10' },
  { label: 'Garde', value: '× 2' },
  { label: 'Valeur, pour le preneur', value: '+94', total: true },
];
const Bot = ({ name }: { name: string }) => (
  <>
    {`${name} `}
    <Icon name="bot" />
  </>
);

export default function Results() {
  return (
    <div className="kit-row kit-results">
      <KitItem label="issue, rôles, robot · hôte">
        <ResultsPanel
          title="Tu es Président"
          outcome="Manche 3 terminée"
          breakdown={<ResultSteps steps={[{ label: 'Robots', value: 'ne marquent pas' }]} />}
          footer={<HostNext host onNext={none} />}
        >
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
      <KitItem label="issue (ok), étapes, calcul ouvert, 0 sans signe · les autres">
        <ResultsPanel
          title="Léa gagne sa Garde"
          outcome="Contrat rempli de 12 points"
          tone="ok"
          breakdown={<ResultSteps steps={STEPS} />}
          details={<ResultSteps steps={COUNT} />}
          detailsOpen
          footer={<HostNext host={false} waiting="L'hôte lance la donne suivante." />}
        >
          <ScoreRow color={LEA} who="Léa" badge={<Badge>Preneur</Badge>} points={282} zero="0" />
          <ScoreRow color={TOM} who="Tom" badge={<Badge tone="neutral">Défense</Badge>} points={-94} zero="0" />
          <ScoreRow color={ZOE} who="Zoé" badge={<Badge tone="neutral">Défense</Badge>} points={-94} zero="0" />
          <ScoreRow
            color={ROBOT}
            who={<Bot name="Max" />}
            badge={<Badge tone="neutral">Défense</Badge>}
            points={-94}
            zero="0"
          />
        </ResultsPanel>
      </KitItem>
      <KitItem label="places">
        <ResultsPanel title="Tu gagnes la partie">
          <ScoreRow rank={1} color={LEA} who="Toi" points={10} />
          <ScoreRow rank={2} color={ROBOT} who={<Bot name="Biscotte" />} bot points={null} />
          <ScoreRow rank={3} color={TOM} who="Tom" points={2} />
        </ResultsPanel>
      </KitItem>
      <KitItem label="issue (danger), équipes et joueurs, note, colonne, calcul fermé">
        <ResultsPanel
          title="Nous chutons 110 ♥"
          outcome="Chute de 18 points"
          tone="danger"
          note="Score de la partie : Nous 340, Eux 610"
          breakdown={
            <ResultSteps
              steps={[
                { label: 'À faire', value: '110 points' },
                { label: 'Faits par Nous', value: '92 points' },
              ]}
            />
          }
          details={<ResultSteps steps={[{ label: 'Total Eux', value: '+270', total: true }]} />}
        >
          <ScoreRow
            who="Nous"
            detail="Toi et Zoé"
            badge={<Badge tone="neutral">Preneurs</Badge>}
            extra="92 pts"
            points={0}
          />
          <ScoreRow
            who="Eux"
            detail={<Bot name="Biscotte et Tom" />}
            badge={<Badge tone="neutral">Défense</Badge>}
            extra="70 pts"
            points={270}
          />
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
