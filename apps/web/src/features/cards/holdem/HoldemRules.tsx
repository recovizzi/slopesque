// The rules of the Texas Hold'em, with the chips and the hands drawn.
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { Holdem as H } from '@slopesque/engines';
import { Note, RulesModal, RulesSection, Stack } from '../../../design';
import { RuleCards } from '../faces';
import { TableBadge } from '../SeatPill';
import { ChipSvg } from './Chips';
import { HoldemCard } from './HoldemCard';
import { PositionMark } from './HoldemSeats';
import { CHIP_LOOK } from './chips';
import { fmt } from '../model';

/** A row of cards, by their ids (« S14 H13 »). */
const Row = ({ ids }: { ids: string }) => (
  <RuleCards>
    {ids.split(' ').map(id => (
      <HoldemCard key={id} card={H.card(id)} className="small" />
    ))}
  </RuleCards>
);
/** A line of the rules' lists: the move, what it does. */
const Line = ({ what, why }: { what: string; why: string }) => (
  <li>
    <TableBadge>{what}</TableBadge>
    <span>{why}</span>
    <b></b>
  </li>
);
const HANDS: [string, string, string][] = [
  ['Quinte flush royale', 'S14 S13 S12 S11 S10', 'As, Roi, Dame, Valet, 10 de la même couleur : imbattable'],
  ['Quinte flush', 'H9 H8 H7 H6 H5', 'Cinq cartes qui se suivent, de la même couleur'],
  ['Carré', 'C12 D12 H12 S12 D3', 'Quatre cartes de même valeur'],
  ['Full', 'S10 H10 D10 C4 S4', 'Un brelan et une paire (« full aux 10 par les 4 »)'],
  ['Couleur', 'D13 D10 D8 D4 D2', 'Cinq cartes de la même couleur, qui ne se suivent pas'],
  ['Quinte', 'C9 D8 S7 H6 C5', "Cinq cartes qui se suivent ; l'As compte aussi pour 1 : 5-4-3-2-A"],
  ['Brelan', 'H7 S7 D7 C13 S2', 'Trois cartes de même valeur'],
  ['Double paire', 'S11 D11 C4 H4 S14', 'Deux paires'],
  ['Paire', 'H14 C14 S9 D6 H3', 'Deux cartes de même valeur'],
  ['Hauteur', 'S13 D11 H8 C5 S3', 'Rien de tout ça : la plus haute carte compte (« hauteur Roi »)'],
];

export function HoldemRules({ onClose }: { onClose: () => void }) {
  return (
    <RulesModal title={`${CARD_GAME_NAMES.holdem} — les règles`} onClose={onClose}>
      <RulesSection title="But">
        <p>
          Une partie se joue en <b>tournoi</b> avec des <b>jetons fictifs</b> : tout le monde commence avec la même
          banque ; qui n'a plus de jetons est <b>éliminé</b> ; le dernier à en avoir gagne. Chaque main, on remporte le{' '}
          <b>pot</b> (toutes les mises) avec la meilleure combinaison, ou parce que les autres se sont couchés. La plus
          grosse banque porte la couronne 👑.
        </p>
        <Note>
          Points au classement selon la place : 10 × (nombre de places − sa place). À 6 : le 1er +50, le 2e +40… le
          dernier 0. Les robots ne marquent pas.
        </Note>
      </RulesSection>
      <RulesSection title="Les jetons">
        <p className="hd-rule-chips">
          {H.CHIP_VALUES.map(v => (
            <span key={v}>
              <ChipSvg v={v} />
              <b>{fmt(v)}</b>
              <small>{CHIP_LOOK[v]!.name}</small>
            </span>
          ))}
        </p>
        <p>
          À ton tour, <b>clique tes jetons</b> : ils s'ajoutent à ta mise, sous ta place ; « Relancer à … » la confirme,
          « Effacer » la reprend. Ou utilise les boutons : se coucher, parler, suivre, tapis, et les raccourcis min, ½
          pot, pot.
        </p>
        <Note>
          Les mises de chacun restent devant lui pendant le tour, puis glissent au pot ; à la fin de la main, le pot
          part au gagnant.
        </Note>
      </RulesSection>
      <RulesSection title="Une main">
        <p>
          Chacun reçoit <b>2 cartes cachées</b>. Puis viennent, entre quatre tours de mises, les <b>cartes communes</b>{' '}
          au milieu, pour tous :
        </p>
        <div className="rule-example">
          <span className="rule-arrow">Ta main</span>
          <Row ids="S14 H13" />
          <span className="rule-arrow">flop</span>
          <Row ids="D14 C7 S2" />
          <span className="rule-arrow">turn</span>
          <Row ids="H9" />
          <span className="rule-arrow">river</span>
          <Row ids="C13" />
        </div>
        <p>
          À l'abattage, chacun fait sa <b>meilleure combinaison de 5 cartes</b> parmi ses 2 et les 5 communes (même sans
          utiliser les siennes). Ici : double paire, As et Rois.
        </p>
      </RulesSection>
      <RulesSection title="Le bouton et les blindes">
        <p>
          Le <PositionMark mark="D" /> (le bouton, le donneur) avance d'une place à chaque main. À sa gauche, la{' '}
          <PositionMark mark="PB" /> (petite blinde) et la <PositionMark mark="GB" /> (grosse blinde) misent d'office
          avant de voir leurs cartes : il y a toujours quelque chose à gagner.
        </p>
        <p>
          Avant le flop, le joueur à gauche de la grosse blinde parle le premier, la grosse blinde la dernière. Après,
          le premier joueur à gauche du bouton. <b>À deux</b>, le bouton est la petite blinde : il parle le premier
          avant le flop, le dernier ensuite.
        </p>
      </RulesSection>
      <RulesSection title="Parler">
        <Stack as="ol" gap={2} className="rule-roles">
          <Line what="Se coucher" why="abandonner la main (et ce qu'on a déjà misé)" />
          <Line what="Parler" why="ne rien miser, quand personne n'a misé ce tour-ci" />
          <Line what="Suivre" why="mettre autant que la plus grosse mise" />
          <Line what="Miser / Relancer" why="mettre plus : les autres devront suivre" />
          <Line what="Tapis" why="miser tous ses jetons" />
        </Stack>
        <p>
          <b>No Limit</b> : on peut miser jusqu'à toute sa banque. Une relance vaut au moins la relance précédente :
          blindes 10 / 20, Zoé relance à 60 (+40) → la suivante au moins à 100 (+40). La première mise d'un tour : au
          moins la grosse blinde.
        </p>
        <Note>
          Un tapis plus petit qu'une relance complète ne rouvre pas les enchères : ceux qui avaient déjà parlé suivent
          ou se couchent.
        </Note>
      </RulesSection>
      <RulesSection title="Les combinaisons, de la plus forte à la plus faible">
        <Stack as="ol" gap={3} className="hd-ranks">
          {HANDS.map(([n, ids, help]) => (
            <li key={n}>
              <span className="hd-rank-name">
                <b>{n}</b>
                <small>{help}</small>
              </span>
              <Row ids={ids} />
            </li>
          ))}
        </Stack>
        <p>
          À combinaison égale, la plus haute gagne (paire d'As contre paire de Rois), puis les cartes restantes, les{' '}
          <b>kickers</b> :
        </p>
        <div className="rule-example">
          <Row ids="S14 H14 D13 C9 S4" />
          <span className="rule-arrow ok">bat</span>
          <Row ids="D14 C14 H12 S9 D4" />
          <span className="rule-arrow">le Roi contre la Dame</span>
        </div>
        <Note>
          Les couleurs ne départagent jamais : à égalité parfaite, le pot est partagé (le jeton de 5 en trop au premier
          gagnant à gauche du bouton).
        </Note>
      </RulesSection>
      <RulesSection title="Tapis et pots annexes">
        <p>
          Un joueur à tapis ne peut gagner que ce qu'il a pu suivre de chaque adversaire. Le reste forme un{' '}
          <b>pot annexe</b>, joué entre les autres.
        </p>
        <Note>
          Exemple : Léa (300 jetons) fait tapis, Malo et Zoé suivent puis misent encore 400 chacun. Pot principal 900
          (Léa, Malo, Zoé), pot annexe 800 (Malo et Zoé). Léa a la meilleure main, Malo la deuxième : 900 pour Léa, 800
          pour Malo.
        </Note>
        <p>
          Quand plus personne ne peut miser, les mains sont retournées et les cartes communes sortent jusqu'au bout.
        </p>
      </RulesSection>
      <RulesSection title="Les blindes montent">
        <p>
          Selon le réglage de l'hôte, toutes les 5, 10 ou 20 mains : 10 / 20, 20 / 40, 30 / 60, 40 / 80, 60 / 120, 80 /
          160, 100 / 200, 150 / 300… La partie accélère, les banques courtes doivent oser.
        </p>
        <Note>
          Une mise que personne n'a suivie revient à son joueur. Un joueur seul en jeu (les autres couchés) gagne sans
          abattage ; ses cartes sont quand même montrées à la fin, pour comprendre la main.
        </Note>
      </RulesSection>
    </RulesModal>
  );
}
