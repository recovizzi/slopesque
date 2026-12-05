// The strip's scope (anim/scope.ts): « Image | Sélection | Toutes », a glass choice at the right of the thumbnails.
// Where the strip has no room (narrow, folded) the choice is at the head of its « ⋯ » instead, and this shows only a
// small badge when the scope is not « Sélection » (`ScopeBadge`).
import { Segmented } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { SCOPES } from './scope';

export function ScopeControl() {
  const store = useEditorStore();
  const scope = useEditor(s => s.scope);
  return (
    <Segmented
      className="draw-scope"
      tone="glass"
      size="xs"
      label="Agir sur"
      options={SCOPES.map(o => ({ ...o }))}
      value={scope}
      onChange={value => store.getState().set({ scope: value })}
    />
  );
}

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
