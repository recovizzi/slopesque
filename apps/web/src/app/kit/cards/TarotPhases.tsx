// ?kit: my side of the Tarot's table after the bidding (features/cards/tarot/TarotMe.tsx) — at 5, the King to call (the
// one in my hand marked « seul »); the chien taken, my écart to make: its pile empty, then begun (at 4 and at 5; a card
// clicked goes to the pile, one of the pile back to the hand); my first card with a chelem to announce (a click asks
// first); a poignée to show, at rest and hovered (shown here as a forced state: its trumps out), two to choose from, at
// 5 with the Excuse; a trick led, my card to play — at the panel's usual width and at its narrowest. Static data.
import { cls, cssVars } from '../../../design';
import { TarotMe } from '../../../features/cards/tarot/TarotMe';
import {
  CHIEN_4,
  CHIEN_5,
  HAND_4,
  HAND_5,
  HAND_POIGNEE,
  HAND_POIGNEE_2,
  HAND_POIGNEE_5,
  KIT_ACT,
  KIT_WIDTHS,
  kitName,
  ME,
  tarotAt,
  type TarotState,
} from './tarot-states';

export const title = 'Tarot : appel, écart, jeu';
export const order = 49;

const led = () => {
  const t = tarotAt({ seats: 4, hand: HAND_4, took: 'garde', phase: 'play' });
  t.taker = 'p1';
  t.started = ['p1'];
  t.trick = [{ by: 'p1', card: { id: 'H3', kind: 'suit', r: 3, s: 'H' } }];
  return t;
};
/** `kit`: the class of a forced state (kit-cards.css); `picked`: the cards of an écart begun. */
type Row = { id: string; name: string; s: TarotState; kit?: string; picked?: string[] };
const DOG_4 = { seats: 4, hand: HAND_4, took: 'garde', phase: 'dog', chien: CHIEN_4 } as const;
const STATES = [
  ...(
    [
      {
        id: 'call',
        name: 'à 5 : appeler un Roi (le mien : « seul »)',
        s: { seats: 5, hand: HAND_5, took: 'garde', phase: 'call' },
      },
      { id: 'dog', name: 'le chien pris : l’écart, vide', s: DOG_4 },
      { id: 'dog-picked', name: 'l’écart commencé (3 / 6)', s: DOG_4, picked: ['S3', 'D9', 'C8'] },
      {
        id: 'dog-five',
        name: 'à 5 : l’écart (2 / 3)',
        s: { seats: 5, hand: HAND_5, took: 'garde', phase: 'dog', chien: CHIEN_5 },
        picked: ['S7', 'C6'],
      },
      {
        id: 'chelem',
        name: 'ma première carte : chelem ? (clic : la confirmation)',
        s: { seats: 4, hand: HAND_4, took: 'garde' },
      },
      { id: 'poignee', name: 'dix atouts : poignée', s: { seats: 4, hand: HAND_POIGNEE, took: 'prise' } },
      {
        id: 'poignee-peek',
        name: 'la poignée survolée : ses atouts',
        s: { seats: 4, hand: HAND_POIGNEE, took: 'prise' },
        kit: 'kit-peek-handful-1',
      },
      {
        id: 'poignee-two',
        name: 'treize atouts et l’Excuse : simple ou double (la double survolée)',
        s: { seats: 4, hand: HAND_POIGNEE_2, took: 'prise' },
        kit: 'kit-peek-handful-2',
      },
      {
        id: 'poignee-five',
        name: 'à 5, sept atouts et l’Excuse (survolée)',
        s: { seats: 5, hand: HAND_POIGNEE_5, took: 'garde' },
        kit: 'kit-peek-handful-1',
      },
    ] satisfies Row[]
  ).map((st: Row) => ({ ...st, t: tarotAt(st.s) })),
  { id: 'led', name: 'un pli entamé : à moi', t: led(), kit: undefined, picked: undefined },
];

export default function TarotPhasesDemo() {
  return (
    <div className="kit-bids">
      {KIT_WIDTHS.map(width => (
        <div key={width.id} className="kit-bids-width" style={cssVars({ w: `${width.w}px` })}>
          <h3>{width.name}</h3>
          {STATES.map(st => (
            <div key={st.id} className="kit-bids-row">
              <span>{st.name}</span>
              <div className={cls('kit-bid', st.kit)} data-bid={`tarot-${width.id}-${st.id}`}>
                <div className="cards-game tarot">
                  <div className="cg-me">
                    <TarotMe t={st.t} me={ME} name={kitName} act={KIT_ACT} picked={st.picked} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
