// Dessin's home (openspec add-draw-app, « Accueil et projets »; mockup § 2.1): the two starts — « Page vide » and
// « Partir d'une image » (a file chosen, pasted with Ctrl+V, or dropped anywhere on the home) —, then « Mes projets »
// with their count and the space taken on the device, the most recently opened first, and one short line: « Sur cet
// appareil seulement · 30 jours après la dernière ouverture ». Labels only, no sentence of explanation.
import { useEffect, useEffectEvent, useRef } from 'react';
import { Choice, DropZone, FileInput, Icon, Note, ScrollArea, useNow } from '../../../design';
import { pastedFile } from '../../../lib/image-file';
import { countLine } from './model';
import { ProjectCard, type CardAction } from './ProjectCard';
import { MEMORY_ONLY } from './storage';
import type { ListedProject } from './useProjectList';

export interface HomeProps {
  projects: readonly ListedProject[];
  /** The list read (before: nothing said). */
  loaded: boolean;
  /** Working in memory only (no IndexedDB): said. */
  memory: boolean;
  /** Paste taken (Dessin shown, its home, no window open). */
  pasting: boolean;
  onBlank: () => void;
  onPicture: (file: Blob, name: string | null) => void;
  onOpen: (id: string) => void;
  onAction: (id: string, a: CardAction) => void;
}

/** A field being typed in: its paste is its own (the chat's field, a name). */
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, [contenteditable]') !== null);

export function Home({ projects, loaded, memory, pasting, onBlank, onPicture, onOpen, onAction }: HomeProps) {
  const now = useNow(60_000);
  const input = useRef<HTMLInputElement>(null);
  const paste = useEffectEvent((e: ClipboardEvent) => {
    const file = e.clipboardData && !typing(e.target) ? pastedFile(e.clipboardData) : null;
    if (!file) return;
    e.preventDefault();
    onPicture(file, file.name && file.name !== 'image.png' ? file.name : null);
  });
  useEffect(() => {
    if (!pasting) return;
    const take = (e: ClipboardEvent) => paste(e);
    document.addEventListener('paste', take);
    return () => document.removeEventListener('paste', take);
  }, [pasting]);
  return (
    <DropZone className="dw-home" label="Dépose ton image" icon="image" onFile={f => onPicture(f, f.name)}>
      <ScrollArea className="dw-home-scroll" viewClassName="dw-home-body">
        <div className="dw-starts">
          <Choice
            className="dw-start"
            media={
              <span className="dw-start-icon">
                <Icon name="plus" size={24} />
              </span>
            }
            title="Page vide"
            help="Un format, un fond"
            onClick={onBlank}
          />
          <Choice
            className="dw-start"
            media={
              <span className="dw-start-icon">
                <Icon name="image" size={24} />
              </span>
            }
            title="Partir d’une image"
            help="Photo, GIF ou SVG · Ctrl+V"
            onClick={() => input.current?.click()}
          />
          <FileInput ref={input} accept="image/*" onFiles={([f]) => onPicture(f, f.name)} />
        </div>
        {memory && <Note tone="danger">{MEMORY_ONLY}</Note>}
        <div className="dw-home-head">
          <h2>Mes projets</h2>
          <span className="dw-home-count">{countLine(projects, memory)}</span>
        </div>
        {projects.length > 0 ? (
          <ul className="dw-projects">
            {projects.map(p => (
              <ProjectCard
                key={p.id}
                project={p}
                now={now}
                onOpen={() => onOpen(p.id)}
                onAction={a => onAction(p.id, a)}
              />
            ))}
          </ul>
        ) : (
          loaded && <Note>Aucun projet</Note>
        )}
        <Note>Sur cet appareil seulement · 30 jours après la dernière ouverture</Note>
      </ScrollArea>
    </DropZone>
  );
}
