// The wheel's propositions for everyone else (and for the host during a draw): each one's colour, name, weight and
// share; the winner crowned after a draw.
import { Wheel } from '@slopesque/engines';
import { cls, Crown, cssVars, EmptyState, List } from '../../design';
import { itemColor, itemName, pct, weightText, type WheelItem } from './model';

export function WheelLegend({ items, winner = null }: { items: WheelItem[]; winner?: number | null }) {
  if (!items.length) return <EmptyState framed>La roue est vide pour l'instant.</EmptyState>;
  const sh = Wheel.shares(items);
  return (
    <List as="ol" variant="bare" className="wheel-legend">
      {items.map((it, i) => (
        <li key={i} className={i === winner ? 'wheel-win' : undefined} style={cssVars({ c: itemColor(i) })}>
          <span className="wheel-swatch" />
          <span className={cls('wheel-legend-label', !it.label.trim() && 'is-empty')}>
            {i === winner && <Crown label="Gagnant" className="wheel-crown" />}
            {itemName(it, i)}
          </span>
          <small>{weightText(it)}</small>
          <b>{`${pct(sh[i])} %`}</b>
        </li>
      ))}
    </List>
  );
}
