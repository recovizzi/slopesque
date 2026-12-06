// The strip's scope out of its menu (anim/scope.ts; spec draw-app « Frise : portée des actions », proposal choice 24):
// the choice itself is at the head of the strip's « ⋯ » (StripMenu.tsx), at any width, leaving the strip to the
// thumbnails; outside the menu, a small badge beside the « ⋯ » says it when it is not « Sélection » (the default,
// back at each opening) — a scope forgotten changes where strokes and new layers go —, and `scopeTip` the « ⋯ »'s tip.
import { useEditor } from '../store/context';
import { SCOPES, type Scope } from './scope';

/** The « ⋯ »'s tip: « Actions sur les images », and the scope when it is not « Sélection ». */
export const scopeTip = (scope: Scope) =>
  scope === 'selection'
    ? 'Actions sur les images'
    : `Actions sur les images — portée : ${SCOPES.find(o => o.value === scope)?.label ?? ''}`;

export function ScopeBadge() {
  const scope = useEditor(s => s.scope);
  if (scope === 'selection') return null;
  const o = SCOPES.find(x => x.value === scope);
  return (
    <span className="draw-scope-badge" title={o?.title} role="note" aria-label={`Portée : ${o?.label}`}>
      {o?.label}
    </span>
  );
}
