// A project open in the editor (openspec add-draw-app, « Enregistrement », design.md § 4): the reusable editor
// (features/draw/editor) mounted with the full profile, one mounting per project (`key`), the host's slots filled —
// the title (the project's name, a click renames it; its saving state) and the « envoyer » round (export/: the export window) —, each
// step saved (useSaver). Closing never asks: what changed is saved, then the home is back.
import { useRef, useState } from 'react';
import { FULL_PROFILE, type BlobId, type DrawDocument } from '@slopesque/draw';
import { useStore } from '../../../app/store';
import type { ReturnPath } from '../../apps/open';
import { DrawEditor, type DrawEditorHandle } from '../editor';
import { ExportButton } from './export/ExportButton';
import { ProjectTitle } from './ProjectTitle';
import type { ProjectMeta, ProjectStore } from './storage';
import { useSaver } from './useSaver';

export interface Editing {
  meta: ProjectMeta;
  doc: DrawDocument;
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
  const { meta, doc, blobs, thumbless } = editing;
  const handle = useRef<DrawEditorHandle>(null);
  const [name, setName] = useState(meta.name);
  const saver = useSaver(store, meta.id, handle, thumbless ? { doc, blobs } : null);
  return (
    <div className="dw-editor-host">
      <DrawEditor
        profile={FULL_PROFILE}
        document={doc}
        blobs={blobs}
        onChange={saver.change}
        onClose={() => onClose(saver.flush())}
        onSave={() => void saver.flush()}
        title={
          <ProjectTitle
            name={name}
            state={saver.state}
            memory={store.kind === 'memory'}
            onRename={next => {
              setName(next);
              void store.rename(meta.id, next).catch(() => undefined);
            }}
          />
        }
        send={<ExportButton handle={handle} name={name} back={editing.back} />}
        handle={handle}
        onMessage={m => (m.error ? useStore.getState().fail(m.text) : useStore.getState().toast(m.text, 'neutral'))}
      />
    </div>
  );
}
