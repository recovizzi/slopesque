// ?kit: my side of the Tarot's table after the bidding (features/cards/tarot/TarotMe.tsx) — at 5, the King to call;
// the chien taken, my écart to make; my first card with a chelem to announce; ten trumps, a poignée to show; a trick
// led, my card to play — at the panel's usual width and at its narrowest. Static data: nothing is dealt.
import { cssVars } from '../../../design';
import { TarotMe } from '../../../features/cards/tarot/TarotMe';
import {
  CHIEN_4,
  HAND_4,
  HAND_5,
  HAND_POIGNEE,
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
const STATES = [
  ...(
    [
      { id: 'call', name: 'à 5 : appeler un Roi', s: { seats: 5, hand: HAND_5, took: 'garde', phase: 'call' } },
      {
        id: 'dog',
        name: 'le chien pris : l’écart',
        s: { seats: 4, hand: HAND_4, took: 'garde', phase: 'dog', chien: CHIEN_4 },
      },
      { id: 'chelem', name: 'ma première carte : chelem ?', s: { seats: 4, hand: HAND_4, took: 'garde' } },
      { id: 'poignee', name: 'dix atouts : poignée', s: { seats: 4, hand: HAND_POIGNEE, took: 'prise' } },
    ] satisfies { id: string; name: string; s: TarotState }[]
  ).map(st => ({ id: st.id, name: st.name, t: tarotAt(st.s) })),
  { id: 'led', name: 'un pli entamé : à moi', t: led() },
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
              <div className="kit-bid" data-bid={`tarot-${width.id}-${st.id}`}>
                <div className="cards-game tarot">
                  <div className="cg-me">
                    <TarotMe t={st.t} me={ME} name={kitName} act={KIT_ACT} />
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
