// The tricks won at the Tarot: my pile (WonPile) and its words, and a player's tricks shown over the darkened table
// while his pill or my pile is hovered, each trick as a small fan, in a grid that fits the table (TricksView).
import { Tarot as TA } from '@slopesque/engines';
import { cssVars } from '../../../design';
import { TricksView, WonPile } from '../Tricks';
import { TarotCard } from './TarotCard';

/** My pile: hovered, my tricks (unless the host hid them). */
export function MyPile({ count, me, look }: { count: number; me: string; look: boolean }) {
  return (
    <WonPile
      count={count}
      me={me}
      hover={count > 0 && look}
      title={
        count
          ? look
            ? 'Survoler pour voir tes plis'
            : "Plis cachés : l'hôte a désactivé leur consultation"
          : 'Tes plis gagnés viendront ici'
      }
    />
  );
}

/** A player's won tricks. */
export function WonTricks({ tricks, name }: { tricks: TA.TPlay[][]; name: string }) {
  return (
    <TricksView title={`Plis gagnés par ${name} · ${tricks.length}`}>
      <div className="tv-grid">
        {tricks.map(plays => (
          <div key={plays[0]!.card.id} className="tv-trick" style={cssVars({ m: (plays.length - 1) / 2 })}>
            {plays.map((p, k) => (
              <span key={p.card.id} className="tv-card" style={cssVars({ k })}>
                <TarotCard card={p.card} />
              </span>
            ))}
          </div>
        ))}
      </div>
    </TricksView>
  );
}
