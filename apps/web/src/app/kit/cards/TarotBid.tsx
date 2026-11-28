// ?kit: the Tarot's bidding, my side of the table (features/cards/tarot/TarotMe.tsx) — my turn with nothing bid yet;
// after a Prise, then a Garde sans by another; not my turn; at 5 — the contracts compact (the table's), then full —
// at the panel's usual width (the stage about 486 px) and at its narrowest (360 px: the stage about 336 px). Static
// data (app/kit/cards/tarot-states.ts): nothing is dealt.
import { cssVars } from '../../../design';
import { TarotMe } from '../../../features/cards/tarot/TarotMe';
import { HAND_4, HAND_5, KIT_ACT, KIT_WIDTHS, kitName, ME, tarotAt, type TarotState } from './tarot-states';

export const title = 'Enchères du Tarot';
export const order = 48;

const LAYOUTS = [{ id: 'compact' }, { id: 'full' }] as const;

const STATES = (
  [
    { id: 'open', name: 'à moi, rien d’annoncé (à 4, 1 bout)', s: { seats: 4, hand: HAND_4 } },
    { id: 'prise', name: 'après une Prise', s: { seats: 4, hand: HAND_4, before: ['prise'] } },
    { id: 'sans', name: 'après une Garde sans', s: { seats: 4, hand: HAND_4, before: ['pass', 'sans'] } },
    { id: 'wait', name: 'pas mon tour', s: { seats: 4, hand: HAND_4, before: ['pass'], turn: 'other' } },
    { id: 'five', name: 'à 5, 3 bouts', s: { seats: 5, hand: HAND_5, before: ['pass'] } },
  ] satisfies { id: string; name: string; s: TarotState }[]
).map(st => ({ ...st, t: tarotAt(st.s) }));

export default function TarotBidDemo() {
  return (
    <div className="kit-bids">
      {KIT_WIDTHS.map(width => (
        <div key={width.id} className="kit-bids-width" style={cssVars({ w: `${width.w}px` })}>
          <h3>{width.name}</h3>
          {LAYOUTS.map(layout =>
            STATES.map(st => (
              <div key={`${layout.id}-${st.id}`} className="kit-bids-row">
                <span>{`${st.name}${layout.id === 'full' ? ' — cartes complètes' : ''}`}</span>
                <div className="kit-bid" data-bid={`tarot-${width.id}-${layout.id === 'full' ? 'full-' : ''}${st.id}`}>
                  <div className="cards-game tarot">
                    <div className="cg-me">
                      <TarotMe t={st.t} me={ME} name={kitName} act={KIT_ACT} bidLayout={layout.id} />
                    </div>
                  </div>
                </div>
              </div>
            )),
          )}
        </div>
      ))}
    </div>
  );
}
