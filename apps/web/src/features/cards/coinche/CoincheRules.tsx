// The rules of the Coinche, with the cards drawn (each card's points under each kind of contract).
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { Coinche as CO } from '@slopesque/engines';
import { Note, RulesModal, RulesSection, Stack } from '../../../design';
import { RuleCards } from '../faces';
import { TableBadge } from '../SeatPill';
import { CoincheCard, Say, Sign } from './CoincheCard';

type Trump = CO.Trump;

/** A row of cards, by their ids (« H13 H12 »), the trumps marked. */
const Row = ({ ids, trump = null }: { ids: string; trump?: Trump | null }) => (
  <RuleCards>
    {ids.split(' ').map(id => (
      <CoincheCard key={id} card={CO.card(id)} trump={trump} className="small" />
    ))}
  </RuleCards>
);
/** A suit's cards in order, each with its points under this contract (`t`: the trump, or another suit for a plain
 *  one). */
const Values = ({ ranks, s, t }: { ranks: number[]; s: CO.CCard['s']; t: Trump }) => (
  <Stack as="ol" dir="row" wrap gap={3} className="co-values-rule">
    {ranks.map(r => (
      <li key={r}>
        <CoincheCard card={{ id: `${s}${r}`, r, s }} trump={t} className="small" />
        <b>{CO.points({ id: '', r, s }, t)}</b>
      </li>
    ))}
  </Stack>
);
/** A line of the rules' lists: the badge, what it means. */
const Line = ({ what, why, kind, coinche }: { what: string; why: string; kind?: string; coinche?: boolean }) => (
  <li>
    {coinche ? <Say kind="coinche">{what}</Say> : <TableBadge kind={kind}>{what}</TableBadge>}
    <span>{why}</span>
    <b></b>
  </li>
);
const TRUMP_ORDER = [11, 9, 14, 10, 13, 12, 8, 7],
  PLAIN_ORDER = [14, 10, 13, 12, 11, 9, 8, 7];

export function CoincheRules({ onClose }: { onClose: () => void }) {
  return (
    <RulesModal title={`${CARD_GAME_NAMES.coinche} — les règles`} onClose={onClose}>
      <RulesSection title="But">
        <p>
          À 4, en <b>deux équipes de deux</b> : ton partenaire est en face. Chaque donne, une équipe s'engage à faire un
          nombre de points (le <b>contrat</b>) avec la couleur d'atout de son choix ; l'autre défend. La première équipe
          à l'objectif (1 000, 1 500 ou 2 000, réglage de l'hôte) gagne la partie. Des robots complètent les places
          libres.
        </p>
        <Note>Au classement du salon, chaque donne rapporte à chacun les points de son équipe.</Note>
        <Note>
          Distribution (réglage de l'hôte) : <b>aléatoire</b>, le paquet mélangé à chaque donne ; ou <b>à l'ancienne</b>
          , comme à table : les plis ramassés, coupés, distribués 3, 2 puis 3 cartes — plus de mains déséquilibrées.
        </Note>
      </RulesSection>
      <RulesSection title="Les cartes (32) et leurs points">
        <p>
          À l'<b>atout</b>, de la plus forte à la plus faible :
        </p>
        <Values ranks={TRUMP_ORDER} s="H" t="H" />
        <p>
          Dans les <b>autres couleurs</b> :
        </p>
        <Values ranks={PLAIN_ORDER} s="S" t="H" />
        <Note>
          Le Valet et le 9 d'atout sont les plus forts. 152 points dans les cartes, plus 10 pour le <b>dernier pli</b>{' '}
          (« dix de der ») : 162. Faire les 8 plis (le capot) compte 250.
        </Note>
      </RulesSection>
      <RulesSection title="Les enchères">
        <p>
          On joue <b>vers la droite</b> (sens inverse des aiguilles d'une montre). Chacun à son tour, en commençant à
          droite du donneur, <b>annonce</b> un contrat — de 80 à 160 points, par 10, avec une couleur d'atout — plus
          haut que le précédent, ou <b>passe</b>. Le <b>capot</b> (faire tous les plis) est l'annonce la plus haute et
          clôt les enchères. Trois passes après une annonce les terminent ; si les quatre passent d'entrée, on redonne.
        </p>
        <div className="rule-example">
          <Say>
            {'90 '}
            <Sign suit="S" />
          </Say>
          <span className="rule-arrow">puis</span>
          <Say>
            {'100 '}
            <Sign suit="H" />
          </Say>
          <span className="rule-arrow">puis</span>
          <Say kind="pass">Passe</Say>
          <Say kind="pass">Passe</Say>
          <Say kind="pass">Passe</Say>
          <span className="rule-arrow">: contrat 100 à cœur</span>
        </div>
        <p>
          <b>Coincher</b> : un adversaire de la dernière annonce peut, à son tour, la coincher (« vous ne la ferez pas
          ») : elle compte double et les enchères s'arrêtent. Les preneurs peuvent alors <b>surcoincher</b> : quadruple.
          Le capot ne se coinche pas.
        </p>
      </RulesSection>
      <RulesSection title="Sans atout et tout atout">
        <p>
          On peut aussi annoncer un contrat <b>sans atout</b> <Sign suit="SA" /> ou <b>tout atout</b> <Sign suit="TA" />
          , aux mêmes valeurs (80 à 160, capot). Les cartes valent alors autrement — toujours 162 en tout, dix de der
          compris — et il n'y a pas de belote.
        </p>
        <p>
          <b>Sans atout</b> : aucune couleur ne coupe ; fournis la couleur demandée, sinon défausse ce que tu veux. De
          la plus forte à la plus faible :
        </p>
        <Values ranks={PLAIN_ORDER} s="D" t="SA" />
        <p>
          <b>Tout atout</b> : chaque couleur est atout ; fournis la couleur demandée <b>en montant</b> si tu peux, sinon
          défausse. Dans chaque couleur :
        </p>
        <Values ranks={TRUMP_ORDER} s="C" t="TA" />
      </RulesSection>
      <RulesSection title="Jouer">
        <p>Le joueur à droite du donneur entame ; qui remporte un pli entame le suivant. Il faut :</p>
        <Stack as="ol" gap={2} className="rule-roles">
          <Line what="Fournir" why="jouer la couleur demandée si on l'a (sans obligation de monter)" />
          <Line what="Monter à l'atout" why="l'atout demandé, jouer plus fort si on peut" />
          <Line what="Couper" why="sans la couleur, jouer atout…" />
          <Line what="Surcouper / pisser" why="…plus fort qu'un atout adverse déjà posé, sinon un atout plus faible" />
          <Line what="Partenaire maître" why="si ton partenaire gagne le pli, tu joues ce que tu veux" />
        </Stack>
        <div className="rule-example">
          <Row ids="S14" />
          <span className="rule-arrow">sans pique, atout cœur :</span>
          <Row ids="H8" trump="H" />
          <span className="rule-arrow">l'adversaire surcoupe</span>
          <Row ids="H11" trump="H" />
        </div>
        <Note>Le pli va au plus fort atout, sinon à la plus forte carte de la couleur demandée.</Note>
      </RulesSection>
      <RulesSection title="Belote et rebelote">
        <p>
          Le <b>Roi et la Dame d'atout</b> dans une même main : 20 points pour son équipe, annoncés en les jouant («
          Belote », puis « Rebelote »). Ils comptent pour remplir le contrat et restent acquis même s'il chute.
        </p>
        <Row ids="H13 H12" trump="H" />
      </RulesSection>
      <RulesSection title="Le décompte">
        <p>
          Le contrat est <b>rempli</b> si les preneurs font au moins leur annonce (et au moins 82, plus de la moitié),
          belote comprise. Les points se comptent à la dizaine la plus proche.
        </p>
        <Stack as="ol" gap={2} className="rule-roles">
          <Line
            what="Rempli"
            kind="president"
            why="les preneurs marquent leurs points + l'annonce, la défense ses points"
          />
          <Line what="Chuté" why="les preneurs ne marquent rien (sauf leur belote), la défense 160 + l'annonce" />
          <Line what="Coinché" coinche why="l'annonce compte double ; surcoinché, quadruple" />
          <Line what="Capot" why="annoncé : 500 réussi, 500 pour la défense s'il chute" />
        </Stack>
        <p>
          Après le décompte, il s'affiche au premier plan : chaque joueur clique « Continuer » quand il l'a lu ; la
          donne suivante part quand tous sont prêts (ou au bout d'une minute).
        </p>
        <Note>
          Exemple : Léa prend 100 <Sign suit="H" /> ; son équipe fait 92 points + la belote (112), la défense 70 → Léa
          et son partenaire +210 (90 + 100 + 20), la défense +70. Si Malo avait coinché un 120 <Sign suit="S" /> chuté :
          son équipe +400 (160 + 2 × 120).
        </Note>
      </RulesSection>
    </RulesModal>
  );
}
