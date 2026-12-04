// The editor's title slot (openspec add-draw-app, « Enregistrement »): the project's name — a click renames it, in
// place (Enter or leaving the field keeps it, Escape gives the old one back) — and its saving state: « Enregistré »,
// « Enregistrement… », the failure (a full device, 40 MB), or, without storage, that nothing is kept.
import { useState } from 'react';
import { Pressable, TextInput, cls } from '../../../design';
import { NAME_MAX, cleanName } from './model';
import { MEMORY_ONLY } from './storage';
import type { SaveState } from './useSaver';

export interface ProjectTitleProps {
  name: string;
  state: SaveState;
  /** Working in memory only (no IndexedDB). */
  memory: boolean;
  onRename: (name: string) => void;
}

const stateText = (s: SaveState, memory: boolean) =>
  s.kind === 'failed' ? s.message : s.kind === 'saving' ? 'Enregistrement…' : memory ? MEMORY_ONLY : 'Enregistré';

export function ProjectTitle({ name, state, memory, onRename }: ProjectTitleProps) {
  const [typing, setTyping] = useState<string | null>(null);
  const done = () => {
    const next = cleanName(typing ?? '');
    setTyping(null);
    if (next && next !== name) onRename(next);
  };
  return (
    <span className="dw-title">
      {typing === null ? (
        <Pressable className="dw-title-name" data-tip="Renommer" onClick={() => setTyping(name)}>
          {name}
        </Pressable>
      ) : (
        <TextInput
          className="dw-title-input"
          aria-label="Nom du projet"
          value={typing}
          maxLength={NAME_MAX}
          autoFocus
          onChange={e => setTyping(e.target.value)}
          onBlur={done}
          onKeyDown={e => {
            e.stopPropagation(); // the editor's shortcuts stay out of the name
            if (e.key === 'Enter') done();
            if (e.key === 'Escape') setTyping(null);
          }}
        />
      )}
      <span className={cls('dw-title-state', (state.kind === 'failed' || memory) && 'is-warn')} role="status">
        {stateText(state, memory)}
      </span>
    </span>
  );
}
