// The creation of a project (openspec add-draw-app): the window's state (a blank page or a picture, from the home or
// from another app's request), the reading of a picture, the admission of an animation (the reduction window), then the
// project made and stored. The home decides what to do with the 11th project (`withRoom`, `onFull`) and what to open
// (`onCreated`).
import { useRef, useState } from 'react';
import { useStore } from '../../../app/store';
import { useAppRequest, type ReturnPath } from '../../apps/open';
import { admit, readAnimation, type Admitted, type ReadAnimation, type ReductionAnswer, type Refused } from '../editor';
import { buildProject, type NewChoice } from './create';
import { projectName } from './model';
import { dropPicture, readPicture, type Picture } from './picture';
import { DRAW_PROFILE } from './profile';
import type { Editing } from './ProjectEditor';
import { APP } from './request';
import { asStorageError, type ProjectStore } from './storage';

export interface Creating {
  picture: Picture | null;
  arrival: boolean;
  back: ReturnPath | null;
  busy: boolean;
}
export interface Reducing {
  admission: Refused;
  answer(a: ReductionAnswer): void;
}
/** Where a picture comes from: a request from another app brings its angle and its return path. */
type Arrival = { rotation: number; back: ReturnPath | null } | null;

export interface CreationHost {
  store: ProjectStore;
  /** The names taken (a new project's is chosen among them). */
  names: string[];
  /** `go` now, or once a project is deleted when the 10 are taken (`cancel` if not). */
  withRoom(go: () => void, cancel?: () => void): void;
  /** The store is full though the list counted fewer: ask which project to delete, then `go`. */
  onFull(go: () => void): void;
  onCreated(editing: Editing): void;
  /** The list is read again. */
  refresh(): void;
}

const fail = (e: unknown) => useStore.getState().fail(asStorageError(e).message);

export function useCreation({ store, names, withRoom, onFull, onCreated, refresh }: CreationHost) {
  const [creating, setCreating] = useState<Creating | null>(null);
  const [reducing, setReducing] = useState<Reducing | null>(null);
  // the window as it is now: a picture is read asynchronously, the closure that started it may be stale when it ends
  const current = useRef<Creating | null>(null);
  const put = (next: Creating | null) => {
    current.current = next;
    setCreating(next);
  };

  const startPicture = async (blob: Blob, name: string | null, arrival: Arrival = null) => {
    const read = await readPicture(blob, name, arrival?.rotation ?? 0);
    if ('error' in read) return useStore.getState().fail(read.error);
    if (read.note) useStore.getState().toast(read.note, 'neutral');
    withRoom(
      () => {
        dropPicture(current.current?.picture ?? null); // a new picture replaces the one in the window
        put({ picture: read.picture, arrival: arrival !== null, back: arrival?.back ?? null, busy: false });
      },
      () => dropPicture(read.picture),
    );
  };
  useAppRequest(APP, r => void startPicture(r.image, r.name, { rotation: r.rotation, back: r.back }));

  /** An animated picture kept animated: read, then admitted or reduced (the reduction window); null: cancelled;
   *  `still`: its first picture as a still image. */
  const animation = async (c: Creating, choice: NewChoice) => {
    const p = c.picture;
    if (!choice.animated || !p?.animated || p.vector || !DRAW_PROFILE.animation) return undefined;
    const read = await readAnimation(p.blob);
    if (!read) return 'still'; // not decoded here (Firefox before 133), or one picture: its first picture, still
    const ask = (admission: Refused) =>
      new Promise<ReductionAnswer>(resolve => setReducing({ admission, answer: a => (setReducing(null), resolve(a)) }));
    const admitted = await admit(read.info, DRAW_PROFILE.animation, ask);
    return admitted === null ? null : admitted === 'still' ? 'still' : { read, admitted };
  };

  const create = async (c: Creating, asked: NewChoice) => {
    put({ ...c, busy: true });
    try {
      const anim: { read: ReadAnimation; admitted: Admitted } | 'still' | null | undefined = await animation(c, asked);
      if (anim === null) return put({ ...c, busy: false });
      const choice = anim === 'still' ? { ...asked, animated: false } : asked;
      const { doc, blobs } = await buildProject(choice, c.picture, DRAW_PROFILE, anim === 'still' ? undefined : anim);
      const meta = await store.create({ name: projectName(c.picture?.name ?? null, names), doc, blobs });
      onCreated({ meta, doc, past: [], blobs, thumbless: true, back: c.back });
      dropPicture(c.picture);
      put(null);
      refresh();
    } catch (e) {
      put({ ...c, busy: false });
      if (asStorageError(e).failure !== 'full') return fail(e);
      refresh();
      onFull(() => void create(c, asked));
    }
  };

  return {
    creating,
    reducing,
    startPicture: (blob: Blob, name: string | null) => startPicture(blob, name),
    startBlank: () => withRoom(() => put({ picture: null, arrival: false, back: null, busy: false })),
    create: (choice: NewChoice) => {
      if (creating) void create(creating, choice);
    },
    cancel: () => {
      dropPicture(creating?.picture ?? null);
      put(null);
    },
  };
}
