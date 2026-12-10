// The card games' entry in the activities' registry (app/activity.ts, app/activities.ts): the card table's stage, its
// formats — one per game of the protocol, its words from the game's entry (games.ts) —, its picture and words in the
// /activity window and command, its settings in Partie, what the others read of them and the cards' look.
import { CARD_GAMES, cardGameOf, cardsChoice, choiceLabel } from '@slopesque/shared';
import type { ActivityDef, ActivityFormat } from '../../app/activity';
import { useInRoom } from '../../app/session';
import { DeckInfo } from '../decks/DeckChoices';
import { CardsStage } from './CardsStage';
import { CARD_UI } from './games';
import { cardsRows, CardsSettings } from './settings/CardsSettings';

/** A playing card, tilted, with its suit in the middle (the window's picture). */
const Card = ({ x, angle, at, suit, color }: { x: number; angle: number; at: string; suit: string; color: string }) => (
  <g transform={`rotate(${angle} ${at})`}>
    <rect
      x={x}
      y="8"
      width="26"
      height="38"
      rx="4"
      fill="var(--act-white)"
      stroke="var(--act-ink)"
      strokeOpacity=".35"
      strokeWidth="1.5"
    />
    <text x={x + 13} y="33" fontSize="16" textAnchor="middle" fill={color}>
      {suit}
    </text>
  </g>
);

/** After the others' lines: the cards' look the host chose for the game. */
function CardsInfo() {
  return <DeckInfo game={cardGameOf(useInRoom().activity)} />;
}

let formats: ActivityFormat[] | undefined;

export const CARDS_ACTIVITY: ActivityDef<'cards'> = {
  key: 'cards',
  icon: 'cards',
  window: {
    art: (
      <>
        <Card x={18} angle={-12} at="34 28" suit="♠" color="var(--act-ink)" />
        <Card x={36} angle={10} at="48 28" suit="♥" color="var(--act-heart)" />
      </>
    ),
    help: 'Des jeux de cartes à plusieurs',
    formats: 'Choisis le nombre de joueurs, puis le jeu ; des robots complètent les places libres',
  },
  command: { code: 'cartes', names: ['cartes', 'carte', 'cards'] },
  // read when asked, not at load: CARD_UI's modules reach back to the registry through the chat (an import cycle)
  get formats() {
    return (formats ??= CARD_GAMES.map(g => ({
      label: g.name,
      help: CARD_UI[g.key].pick,
      choice: cardsChoice(g.key),
      seats: g.players,
      ...CARD_UI[g.key].command,
    })));
  },
  alone: room => cardsChoice(room.cards.game),
  label: room => choiceLabel(cardsChoice(room.cards.game, room.cards.playerCount)),
  myTurn: room => {
    const seat = room.cards.seats.find(s => s.player === room.me)?.id;
    return !!seat && room.cards[room.cards.game]?.turn === seat;
  },
  Stage: CardsStage,
  partie: {
    help: "Des jeux de cartes à plusieurs : le Trou du cul, le Tarot, le Texas Hold'em et la Coinche. Les manches donnent des points au classement.",
    title: 'Paramètres des cartes',
    Settings: CardsSettings,
    rows: cardsRows,
    Info: CardsInfo,
    rounds: true,
  },
};
