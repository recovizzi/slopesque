// A project open in the editor (openspec add-draw-app, « Enregistrement », design.md § 4): the reusable editor
// (features/draw/editor) mounted with the full profile and the project's kept undo steps, one mounting per project
// (`key`), the host's slots filled — the title (the project's name, a click renames it; its saving state, « Réessayer
// ») and the « envoyer » round (export/: the export window) —, the pickers of « Insérer » (the room's sticker or emoji,
// the same as a book's page: pickers' ROOM_PICTURES), each step saved with its kept steps (useSaver), at once
// on Ctrl+S (a Toast says it is, or why not). The glass's tone (dark, frost) and the layers panel folded are the
// device's (Device.glass, Device.layersFolded): the editor's theme button and the panel's chevron write them, the next
// opening reads them. Closing never asks: what changed is saved and the preview made, then the home is back. A save
// that fails then keeps the editor open, the failure said in a Toast and under the name (« Réessayer »); closing again
// leaves without those changes, said, unless a save succeeded in between. A save that fails as the editor goes, and a
// rename that fails, are said too.
import { useEffect, useRef, useState } from 'react';
import { type BlobId, type DrawDocument, type Snapshot } from '@slopesque/draw';
import { useDeviceGlass } from '../../../app/glass';
import { useStore } from '../../../app/store';
import type { ReturnPath } from '../../apps/open';
import { ROOM_PICTURES } from '../../pickers';
import { DrawEditor, type DrawEditorHandle } from '../editor';
import { ExportButton } from './export';
import { SavedTitle } from './ProjectTitle';
import { DRAW_PROFILE } from './profile';
import { asStorageError, CLOSE_AGAIN, LOST, MEMORY_ONLY, type ProjectMeta, type ProjectStore } from './storage';
import { useSaver } from './useSaver';

export interface Editing {
  meta: ProjectMeta;
  doc: DrawDocument;
  /** Its kept undo steps, older first (none for a new project). */
  past: readonly Snapshot[];
  blobs: ReadonlyMap<BlobId, Blob>;
  /** No fresh preview (none yet, or older than its last save): made when the project is left. */
  thumbless: boolean;
  /** The return path of the request that made it (the export window's first output). */
  back: ReturnPath | null;
}

export interface ProjectEditorProps {
  store: ProjectStore;
  editing: Editing;
  /** Back to the home (the last save written, its preview made). */
  onClose: () => void;
}

export function ProjectEditor({ store, editing, onClose }: ProjectEditorProps) {
  const { meta, doc, past, blobs, thumbless } = editing;
  const handle = useRef<DrawEditorHandle>(null);
  const [name, setName] = useState(meta.name);
  const tone = useDeviceGlass();
  const layersFolded = useStore(s => s.device.layersFolded);
  const setDevice = useStore(s => s.setDevice);
  const fail = (message: string) => useStore.getState().fail(message);
  const saver = useSaver(store, meta.id, handle, {
    stale: thumbless,
    onLost: failure => fail(`${LOST} ${failure.message}`),
  });
  /** « Fermer » was refused once (a failed save, « Fermer encore » said): the next one leaves. A save that succeeds
   *  (by itself, Ctrl+S or « Réessayer ») clears it. */
  const refused = useRef(false);
  useEffect(
    () =>
      saver.status.subscribe(() => {
        if (saver.status.get().kind === 'saved') refused.current = false;
      }),
    [saver.status],
  );
  const close = async () => {
    const failure = await saver.settle();
    if (failure && !refused.current) {
      refused.current = true; // the editor stays: « Réessayer », or « Fermer » again
      return fail(`${failure.message} ${CLOSE_AGAIN}`);
    }
    if (failure) fail(`${LOST} ${failure.message}`);
    onClose();
  };
  const saveNow = async () => {
    const failure = await saver.flush();
    if (failure) fail(failure.message);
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
        onClose={() => void close()}
        onSaveShortcut={() => void saveNow()}
        title={
          <SavedTitle
            name={name}
            status={saver.status}
            memory={store.kind === 'memory'}
            onRetry={() => void saver.flush()}
            onRename={next => {
              const before = name;
              setName(next);
              void store.rename(meta.id, next).catch((e: unknown) => {
                setName(before);
                fail(asStorageError(e).message);
              });
            }}
          />
        }
        send={<ExportButton handle={handle} name={name} back={editing.back} />}
        insert={ROOM_PICTURES}
        {...tone}
        layersFolded={layersFolded}
        onLayersFoldedChange={folded => setDevice({ layersFolded: folded })}
        handle={handle}
        onMessage={m => (m.error ? useStore.getState().fail(m.text) : useStore.getState().toast(m.text, 'neutral'))}
      />
    </div>
  );
}
