// The Tarot's announcements and écart in words (no DOM): the chelem's confirmation, a poignée (its name, its trumps,
// its bonus), a card to call at 5 (mine: I play alone), my écart building up. The rules themselves (the chelem's
// points, which trumps a poignée shows, what the écart takes): engines' Tarot.
import { Tarot as TA } from '@slopesque/engines';
import { plural } from '../model';

type TCard = TA.TCard;
const { CHELEM, HANDFUL_NAMES, HANDFUL_POINTS } = TA;

/** A signed number as the table writes it: « +400 », « −200 ». */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** The chelem's confirmation: its consequence in one line. */
export const CHELEM_ASK = {
  title: 'Annoncer un chelem ?',
  line: `Tous les plis : ${signed(CHELEM.announced)} si tu les fais, ${signed(CHELEM.missed)} sinon. Tu entames.`,
  confirm: 'Annoncer le chelem',
};

/** « 2, 5, 7 et 9 », the Excuse by its name. */
function trumpList(cards: TCard[]) {
  const words = cards.map(c => (c.kind === 'excuse' ? "l'Excuse" : String(c.r)));
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} et ${words.at(-1)}` : (words[0] ?? '');
}

/** A poignée I may show: its name, its trumps (those the engine shows), its bonus and its name for a screen reader. */
export function handfulTerms(hand: TCard[], players: number, level: 1 | 2 | 3) {
  const name = HANDFUL_NAMES[level - 1]!,
    cards = TA.handfulCards(hand, players, level),
    points = HANDFUL_POINTS[level - 1]!;
  return {
    name: name[0]!.toUpperCase() + name.slice(1),
    cards,
    count: plural(cards.length, 'atout'),
    bonus: signed(points),
    label: `Montrer une ${name} : ${points} points pour le camp qui gagne la donne ; ${cards.length} atouts montrés : ${trumpList(cards)}`,
  };
}

/** A card's name with its article: « le Roi de cœur », « la Dame de pique », « le 5 d'atout », « l'Excuse ». */
export const theCard = (card: TCard) =>
  card.kind === 'suit' ? `${card.r === 13 ? 'la' : 'le'} ${TA.cardName(card)}` : TA.cardName(card);

/** A card the taker may call at 5, for a screen reader and its tooltip: in my hand, I play alone. */
export const callLabel = (card: TCard, mine: boolean, players: number) =>
  `Appeler ${theCard(card)}${mine ? ` — ${card.r === 13 ? 'elle' : 'il'} est dans ta main : tu joues seul contre ${players - 1}` : ''}`;

/** My écart so far, for a screen reader: « Ton écart : 2 cartes sur 6 »; a card in it: « Reprendre le 7 de pique ». */
export const ecartLabel = (n: number, size: number) => `Ton écart : ${plural(n, 'carte')} sur ${size}`;
export const takeBackLabel = (card: TCard) => `Reprendre ${theCard(card)}`;
