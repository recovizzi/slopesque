// Dessin over one store of projects (openspec add-draw-app): the home, or the project open in the editor; the
// creation window (a blank page, a picture, a request from another app); the windows of the home (rename, delete, the
// 11th project). A 11th project — created or duplicated — first asks which one to delete; nothing is deleted without
// that choice. The failures of the store are said in a Toast (the work in the editor stays in memory).
import { useState } from 'react';
import { FULL_PROFILE, type EditorProfile } from '@slopesque/draw';
import { useStore } from '../../../app/store';
import { useApps } from '../../apps/store';
import { useAppRequest } from '../../apps/open';
import type { ReturnPath } from '../../apps/open';
import { admit, readAnimation, ReduceWindow, type Admitted, type ReadAnimation, type Refused } from '../editor';
import type { ReductionAnswer } from '../editor';
import { buildProject, type NewChoice } from './create';
import { Home } from './Home';
import { copyName, projectName } from './model';
import { NewProject } from './NewProject';
import { dropPicture, readPicture, type Picture } from './picture';
import { DeleteDialog, FullDialog, RenameDialog } from './ProjectDialogs';
import { ProjectEditor, type Editing } from './ProjectEditor';
import { APP } from './request';
import { asStorageError, hasRoom, type ProjectStore } from './storage';
import { useProjectList } from './useProjectList';

interface Creating {
  picture: Picture | null;
  arrival: boolean;
  back: ReturnPath | null;
  busy: boolean;
}
type Dialog = { kind: 'rename' | 'delete'; id: string } | { kind: 'full'; go: () => void; cancel: () => void } | null;
/** Where a picture comes from: a request from another app brings its angle and its return path. */
type Arrival = { rotation: number; back: ReturnPath | null } | null;

const fail = (e: unknown) => useStore.getState().fail(asStorageError(e).message);

export function DrawProjects({ store, profile = FULL_PROFILE }: { store: ProjectStore; profile?: EditorProfile }) {
  const list = useProjectList(store);
  const shown = useApps(s => s.active === APP);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [creating, setCreating] = useState<Creating | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reducing, setReducing] = useState<{ admission: Refused; answer(a: ReductionAnswer): void } | null>(null);
  const names = list.projects.map(p => p.name);

  /** `then` now, or once a project is deleted when the 10 are taken (`cancel` if not). */
  const withRoom = (go: () => void, cancel = () => {}) =>
    hasRoom(list.projects.length) ? go() : setDialog({ kind: 'full', go, cancel });

  const startPicture = async (blob: Blob, name: string | null, arrival: Arrival = null) => {
    const read = await readPicture(blob, name, arrival?.rotation ?? 0);
    if ('error' in read) return useStore.getState().fail(read.error);
    if (read.note) useStore.getState().toast(read.note, 'neutral');
    withRoom(
      () => {
        dropPicture(creating?.picture ?? null); // a new picture replaces the one in the window
        setCreating({ picture: read.picture, arrival: arrival !== null, back: arrival?.back ?? null, busy: false });
      },
      () => dropPicture(read.picture),
    );
  };
  useAppRequest(APP, r => void startPicture(r.image, r.name, { rotation: r.rotation, back: r.back }));

  /** An animated picture kept animated: read, then admitted or reduced (the reduction window); null: cancelled;
   *  `still`: its first picture as a still image. */
  const animation = async (c: Creating, choice: NewChoice) => {
    const p = c.picture;
    if (!choice.animated || !p?.animated || p.vector || !profile.animation) return undefined;
    const read = await readAnimation(p.blob);
    if (!read) return 'still'; // not decoded here (Firefox before 133), or one picture: its first picture, still
    const ask = (admission: Refused) =>
      new Promise<ReductionAnswer>(resolve => setReducing({ admission, answer: a => (setReducing(null), resolve(a)) }));
    const admitted = await admit(read.info, profile.animation, ask);
    return admitted === null ? null : admitted === 'still' ? 'still' : { read, admitted };
  };

  const create = async (c: Creating, asked: NewChoice) => {
    setCreating({ ...c, busy: true });
    try {
      const anim: { read: ReadAnimation; admitted: Admitted } | 'still' | null | undefined = await animation(c, asked);
      if (anim === null) return setCreating({ ...c, busy: false });
      const choice = anim === 'still' ? { ...asked, animated: false } : asked;
      const { doc, blobs } = await buildProject(choice, c.picture, profile, anim === 'still' ? undefined : anim);
      const meta = await store.create({ name: projectName(c.picture?.name ?? null, names), doc, blobs });
      setEditing({ meta, doc, past: [], blobs, thumbless: true, back: c.back });
      dropPicture(c.picture);
      setCreating(null);
      list.refresh();
    } catch (e) {
      setCreating({ ...c, busy: false });
      if (asStorageError(e).failure !== 'full') return fail(e);
      // the store is full though this list counted fewer (another panel made projects): read again and ask, never retry
      list.refresh();
      setDialog({ kind: 'full', go: () => void create(c, asked), cancel: () => {} });
    }
  };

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
        onBlank={() => withRoom(() => setCreating({ picture: null, arrival: false, back: null, busy: false }))}
        onPicture={(f, name) => void startPicture(f, name)}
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
          profile={profile}
          onCreate={choice => void create(creating, choice)}
          onCancel={() => {
            dropPicture(creating.picture);
            setCreating(null);
          }}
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
