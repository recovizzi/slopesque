// Partie, when the activity is the card games: the settings every game has — the game, its number of players (the
// values each game allows; robots complete the free seats, from the next deal) —, then the game's own (its folder's
// GameSettings: GAME_SETTINGS), then the cards' look (DeckChoices). For the players who aren't the host, the same
// read only: cardsRows (GameInfo).
import {
  CARD_GAME_NAMES,
  CARD_GAMES,
  CARD_PLAYERS,
  cardGameOf,
  cardsChoice,
  type CardGameKey,
} from '@slopesque/shared';
import type { RoomState } from '@slopesque/shared';
import { request } from '../../../app/net';
import { useInRoom } from '../../../app/session';
import { useStore } from '../../../app/store';
import { Field, Note, Select } from '../../../design';
import { DeckChoices } from '../../decks/DeckChoices';
import { COINCHE_SETTINGS } from '../coinche/CoincheSettings';
import { HOLDEM_SETTINGS } from '../holdem/HoldemSettings';
import { TAROT_SETTINGS } from '../tarot/TarotSettings';
import { oneOf, type Ack, type GameSettings, type InfoRow } from './fields';
import { GAME_HELP, LEVEL_NAMES, seatOptions, tooFewNote } from './texts';

/** Each game's own settings (none: the Trou du cul). */
const GAME_SETTINGS: Record<CardGameKey, GameSettings | null> = {
  tdc: null,
  tarot: TAROT_SETTINGS,
  holdem: HOLDEM_SETTINGS,
  coinche: COINCHE_SETTINGS,
};

/** The host's settings (the others: GameInfo, cardsRows). */
export function CardsSettings() {
  const room = useInRoom(),
    me = useStore(s => s.account)?.id,
    fail = useStore(s => s.fail),
    host = room.host === me;
  const game = cardGameOf(room.activity),
    players = room.cards.settings[game] ?? CARD_PLAYERS[game][0],
    // never fewer seats than the players seated (openspec: fix-seating-order): only robots lose a seat
    seated = room.cards.game === game ? room.cards.seats.filter(s => s.player).length : 0;
  const ack: Ack = r => {
    if (!r.ok) fail(r.error ?? '');
  };
  const Own = GAME_SETTINGS[game]?.Fields;
  return (
    <>
      <Field label="Jeu">
        <Select
          value={game}
          disabled={!host}
          onChange={async v => {
            const chosen = oneOf(
              CARD_GAMES.map(g => g.key),
              v,
            );
            if (chosen) ack(await request('activity:choose', { choice: cardsChoice(chosen) }));
          }}
          options={CARD_GAMES.map(g => ({ value: g.key, label: g.name }))}
        />
      </Field>
      <Note>{GAME_HELP[game]}</Note>
      <Field label="Joueurs">
        <Select
          value={players}
          disabled={!host}
          onChange={async v => ack(await request('cards:set-player-count', { game, playerCount: Number(v) }))}
          options={seatOptions(game, seated)}
        />
      </Field>
      <Note>
        À partir de la {game === 'holdem' ? 'partie' : 'donne'} suivante. Prends une place à la table avant la donne ;
        des robots complètent les places libres. Les règles se lisent avec le bouton « i » de la table.
        {tooFewNote(game, seated)}
      </Note>
      {Own && <Own cards={room.cards} host={host} ack={ack} />}
      <DeckChoices game={game} host={host} />
    </>
  );
}

/** The card games' settings as the players who aren't the host read them (GameInfo). */
export function cardsRows(room: RoomState): InfoRow[] {
  const s = room.cards.settings,
    game = cardGameOf(room.activity);
  const bots: InfoRow = ['Niveau des robots', 'Ils jouent avec ce que leur place voit', LEVEL_NAMES[s.bots ?? 'moyen']];
  const deal: InfoRow = [
    'Distribution',
    "À l'ancienne : plis ramassés, coupe, par paquets (plus de mains déséquilibrées)",
    (s.dealMode ?? 'random') === 'classic' ? "À l'ancienne" : 'Aléatoire',
  ];
  return [
    ['Jeu', GAME_HELP[game], CARD_GAME_NAMES[game]],
    [
      'Joueurs',
      'Des robots complètent les places libres',
      `${s[game]}${game === 'tarot' && s.tarot === 5 ? ' · Roi appelé' : ''}`,
    ],
    ...(GAME_SETTINGS[game]?.rows(room.cards, { bots, deal }) ?? []),
  ];
}
