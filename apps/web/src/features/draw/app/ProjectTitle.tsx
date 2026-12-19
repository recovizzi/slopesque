// The editor's title slot (openspec add-draw-app, « Enregistrement »): the project's name — a click renames it, in
// place (Enter or leaving the field keeps it, Escape gives the old one back) — and under it its saving state
// (the saving is automatic: no button): « Enregistré », « Enregistrement… », the failure with its reason (a full
// device, 40 MB) and « Réessayer », or, without storage, that nothing is kept — those two marked `data-urgent`: in a
// narrow panel (where the title is hidden) the editor shows the title for them, state only.
import { useState, useSyncExternalStore } from 'react';
import { Button, InlineEdit, Pressable, cls } from '../../../design';
import { NAME_MAX, cleanName } from './model';
import { MEMORY_ONLY } from './storage';
import type { SaveState, SaveStatus } from './useSaver';

export interface ProjectTitleProps {
  name: string;
  state: SaveState;
  /** Working in memory only (no IndexedDB). */
  memory: boolean;
  onRename: (name: string) => void;
  /** « Réessayer », after a failure. */
  onRetry: () => void;
}

const stateText = (s: SaveState, memory: boolean) =>
  s.kind === 'failed' ? s.message : s.kind === 'saving' ? 'Enregistrement…' : memory ? MEMORY_ONLY : 'Enregistré';

export function ProjectTitle({ name, state, memory, onRename, onRetry }: ProjectTitleProps) {
  const [typing, setTyping] = useState(false);
  const urgent = state.kind === 'failed' || memory;
  return (
    <span className="dw-title" data-urgent={urgent ? '' : undefined}>
      {!typing ? (
        <Pressable className="dw-title-name" data-tip="Renommer" onClick={() => setTyping(true)}>
          {name}
        </Pressable>
      ) : (
        <InlineEdit
          className="dw-title-input"
          aria-label="Nom du projet"
          value={name}
          maxLength={NAME_MAX}
          autoFocus
          clean={cleanName}
          onCommit={onRename}
          onEnd={() => setTyping(false)}
          onKeyDown={e => e.stopPropagation()} // the editor's shortcuts stay out of the name
        />
      )}
      <span className={cls('dw-title-state', urgent && 'is-warn')}>
        <span role="status">{stateText(state, memory)}</span>
        {state.kind === 'failed' && (
          <Button size="xs" onClick={onRetry}>
            Réessayer
          </Button>
        )}
      </span>
    </span>
  );
}

/** The title following the saving state: the only part of the editor's host that renders on it. */
export function SavedTitle({ status, ...rest }: Omit<ProjectTitleProps, 'state'> & { status: SaveStatus }) {
  return <ProjectTitle state={useSyncExternalStore(status.subscribe, status.get)} {...rest} />;
}
