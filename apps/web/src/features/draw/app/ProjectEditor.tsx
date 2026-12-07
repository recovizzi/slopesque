// A project open in the editor (openspec add-draw-app, « Enregistrement », design.md § 4): the reusable editor
// (features/draw/editor) mounted with the full profile and the project's kept undo steps, one mounting per project
// (`key`), the host's slots filled — the title (the project's name, a click renames it; its saving state, « Réessayer »)
// and the « envoyer » round (export/: the export window) —, each step saved with its kept steps (useSaver), at once on
// Ctrl+S (a Toast says it is, or why not). The glass's tone (dark, frost) and the layers panel folded are the
// device's (Device.glass, Device.layersFolded): the editor's theme button and the panel's chevron write them, the next
// opening reads them. Closing never asks: what changed is saved, then the home is back.
import { useRef, useState } from 'react';
import { type BlobId, type DrawDocument, type Snapshot } from '@slopesque/draw';
import { useStore } from '../../../app/store';
import type { ReturnPath } from '../../apps/open';
import { DrawEditor, type DrawEditorHandle } from '../editor';
import { ExportButton } from './export/ExportButton';
import { ProjectTitle } from './ProjectTitle';
import { DRAW_PROFILE } from './profile';
import { MEMORY_ONLY, type ProjectMeta, type ProjectStore } from './storage';
import { useSaver } from './useSaver';

export interface Editing {
  meta: ProjectMeta;
  doc: DrawDocument;
  /** Its kept undo steps, older first (none for a new project). */
  past: readonly Snapshot[];
  blobs: ReadonlyMap<BlobId, Blob>;
  /** No thumbnail yet: saved once the editor can render it. */
  thumbless: boolean;
  /** The return path of the request that made it (the export window's first output). */
  back: ReturnPath | null;
}

export interface ProjectEditorProps {
  store: ProjectStore;
  editing: Editing;
  /** Back to the home, once `saved` (the last save) is written. */
  onClose: (saved: Promise<void>) => void;
}

export function ProjectEditor({ store, editing, onClose }: ProjectEditorProps) {
  const { meta, doc, past, blobs, thumbless } = editing;
  const handle = useRef<DrawEditorHandle>(null);
  const [name, setName] = useState(meta.name);
  const glass = useStore(s => s.device.glass);
  const layersFolded = useStore(s => s.device.layersFolded);
  const setDevice = useStore(s => s.setDevice);
  const saver = useSaver(store, meta.id, handle, thumbless ? { doc, blobs, past } : null);
  const saveNow = async () => {
    const failure = await saver.flush();
    if (failure) useStore.getState().fail(failure.message);
    else if (store.kind === 'memory')
      useStore.getState().toast(MEMORY_ONLY, 'neutral'); // kept for the panel's life only
    else useStore.getState().toast('Projet enregistré', 'ok');
  };
  return (
    <div className="dw-editor-host">
      <DrawEditor
        profile={DRAW_PROFILE}
        document={doc}
        past={past}
        blobs={blobs}
        onChange={saver.change}
        onClose={() => onClose(saver.flush().then(() => undefined))}
        onSaveShortcut={() => void saveNow()}
        title={
          <ProjectTitle
            name={name}
            state={saver.state}
            memory={store.kind === 'memory'}
            onRetry={() => void saver.flush()}
            onRename={next => {
              setName(next);
              void store.rename(meta.id, next).catch(() => undefined);
            }}
          />
        }
        send={<ExportButton handle={handle} name={name} back={editing.back} />}
        glass={glass}
        onGlassChange={tone => setDevice({ glass: tone })}
        layersFolded={layersFolded}
        onLayersFoldedChange={folded => setDevice({ layersFolded: folded })}
        handle={handle}
        onMessage={m => (m.error ? useStore.getState().fail(m.text) : useStore.getState().toast(m.text, 'neutral'))}
      />
    </div>
  );
}
