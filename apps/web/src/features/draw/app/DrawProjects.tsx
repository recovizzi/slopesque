// Dessin over one store of projects (openspec add-draw-app): the home, or the project open in the editor; the
// creation window (a blank page, a picture, a request from another app); the windows of the home (rename, delete, the
// 11th project). A 11th project — created or duplicated — first asks which one to delete; nothing is deleted without
// that choice. The failures of the store are said in a Toast (the work in the editor stays in memory).
import { useState } from 'react';
import { useStore } from '../../../app/store';
import { useApps } from '../../apps/store';
import { ReduceWindow } from '../editor';
import { Home } from './Home';
import { copyName } from './model';
import { NewProject } from './NewProject';
import { DeleteDialog, FullDialog, RenameDialog } from './ProjectDialogs';
import { ProjectEditor, type Editing } from './ProjectEditor';
import { APP } from './request';
import { asStorageError, hasRoom, type ProjectStore } from './storage';
import { useCreation } from './useCreation';
import { useProjectList } from './useProjectList';

type Dialog = { kind: 'rename' | 'delete'; id: string } | { kind: 'full'; go: () => void; cancel: () => void } | null;
const fail = (e: unknown) => useStore.getState().fail(asStorageError(e).message);

export function DrawProjects({ store }: { store: ProjectStore }) {
  const list = useProjectList(store);
  const shown = useApps(s => s.active === APP);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const names = list.projects.map(p => p.name);

  /** `then` now, or once a project is deleted when the 10 are taken (`cancel` if not). */
  const withRoom = (go: () => void, cancel = () => {}) =>
    hasRoom(list.projects.length) ? go() : setDialog({ kind: 'full', go, cancel });

  const creation = useCreation({
    store,
    names,
    withRoom,
    onFull: go => setDialog({ kind: 'full', go, cancel: () => {} }),
    onCreated: setEditing,
    refresh: list.refresh,
  });
  const { creating, reducing } = creation;

  const open = async (id: string) => {
    try {
      const o = await store.open(id);
      if (!o.ok) return useStore.getState().fail('Ce projet ne s’ouvre pas.');
      const thumbless = !list.projects.find(p => p.id === id)?.thumb;
      setEditing({ meta: o.meta, doc: o.doc, past: o.past, blobs: o.blobs, thumbless, back: null });
    } catch (e) {
      fail(e);
      list.refresh();
    }
  };

  const act = (run: () => Promise<unknown>) => {
    setDialog(null);
    void run().catch(fail).finally(list.refresh);
  };
  const target = dialog && dialog.kind !== 'full' ? list.projects.find(p => p.id === dialog.id) : undefined;

  if (editing)
    return (
      <ProjectEditor
        key={editing.meta.id}
        store={store}
        editing={editing}
        onClose={saved => {
          setEditing(null);
          void saved.finally(list.refresh);
        }}
      />
    );
  return (
    <>
      <Home
        projects={list.projects}
        loaded={list.loaded}
        memory={store.kind === 'memory'}
        pasting={shown && !creating && !dialog}
        onBlank={creation.startBlank}
        onPicture={(f, name) => void creation.startPicture(f, name)}
        onOpen={id => void open(id)}
        onAction={(id, a) =>
          a === 'duplicate'
            ? withRoom(() => {
                const p = list.projects.find(x => x.id === id);
                if (p) act(() => store.duplicate(id, copyName(p.name, names)));
              })
            : setDialog({ kind: a, id })
        }
      />
      {creating && (
        <NewProject
          key={creating.picture?.url ?? 'blank'}
          picture={creating.picture}
          arrival={creating.arrival}
          busy={creating.busy}
          onCreate={creation.create}
          onCancel={creation.cancel}
        />
      )}
      {reducing && <ReduceWindow admission={reducing.admission} onAnswer={reducing.answer} />}
      {dialog?.kind === 'full' && (
        <FullDialog
          projects={list.projects}
          onDelete={id => {
            setDialog(null);
            void store.remove(id).then(dialog.go, fail).finally(list.refresh);
          }}
          onCancel={() => {
            dialog.cancel();
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'rename' && target && (
        <RenameDialog
          name={target.name}
          onRename={name => act(() => store.rename(target.id, name))}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'delete' && target && (
        <DeleteDialog
          name={target.name}
          onDelete={() => act(() => store.remove(target.id))}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}
