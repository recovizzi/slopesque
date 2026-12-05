// A trail of levels in a bar of glass (`.breadcrumb`, a `<nav>`): « ‹ Projet › Personnage › Bouche » — the first link
// preceded by « ‹ », each level but the last a button that calls `onSelect` with its rank (0 for the first), the last
// being where we are (not a button, `aria-current="location"`) —, the bar the height of the overlay's controls, and a
// place after the trail for a main action (`action`: Dessin puts « ✓ Appliquer » there). `compact` (a narrow panel):
// only « ‹ » and the current level, then dots, one per level that can be open (`levels`, at least the open ones),
// the open ones filled (●●○); « ‹ » goes up one level (`onSelect(rank − 1)`); the full trail stays in the nav's name,
// for screen readers. In either tone of the glass (glass.css, GlassTone).
// Props: label (« Niveaux »), items (the names, the first level first), onSelect, compact, levels, action, className.
// CSS: breadcrumb.css (no custom property). Classes: `.breadcrumb`, `.is-compact`, `.breadcrumb-levels`.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon } from '../primitives/Icon';
import { Pressable } from '../primitives/Pressable';

export interface BreadcrumbProps {
  label: string;
  items: readonly string[];
  /** A level chosen: its rank in `items`. */
  onSelect(rank: number): void;
  compact?: boolean;
  /** How many levels there can be (the dots of a compact trail); at least the open ones. */
  levels?: number;
  /** A main action after the trail. */
  action?: ReactNode;
  className?: string;
}

export function Breadcrumb({ label, items, onSelect, compact = false, levels, action, className }: BreadcrumbProps) {
  const last = items.length - 1;
  const current = (
    <span className="breadcrumb-current" aria-current="location">
      {items[last]}
    </span>
  );
  const back = (rank: number) => (
    <Pressable
      className="breadcrumb-link"
      aria-label={compact ? `Remonter à ${items[rank]}` : undefined}
      onClick={() => onSelect(rank)}
    >
      {rank === 0 || compact ? <Icon name="chevronLeft" /> : null}
      {compact ? null : items[rank]}
    </Pressable>
  );
  const dots = Math.max(levels ?? 0, items.length);
  return (
    <nav
      className={cls('glass', 'breadcrumb', compact && 'is-compact', className)}
      aria-label={compact ? `${label} : ${items.join(' › ')}` : label}
    >
      {compact ? (
        <>
          {last > 0 && back(last - 1)}
          {current}
          <span className="breadcrumb-levels" aria-hidden="true">
            {Array.from({ length: dots }, (_, i) => (
              <span key={i} className={cls('breadcrumb-dot', i <= last && 'is-open')} />
            ))}
          </span>
        </>
      ) : (
        <ol className="breadcrumb-trail">
          {items.map((name, rank) => (
            <li key={rank}>
              {rank < last ? back(rank) : current}
              {rank < last && <Icon name="chevronRight" className="breadcrumb-sep" />}
            </li>
          ))}
        </ol>
      )}
      {action}
    </nav>
  );
}
