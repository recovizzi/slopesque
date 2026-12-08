// Saving a project (openspec add-draw-app, « Enregistrement »): by itself 1 s after the last change, when the panel
// hides or closes (`pagehide`, the page hidden), when the editor closes or the app goes, and at once on Ctrl+S or
// « Réessayer » (`flush`). No button: the state is said under the project's name (ProjectTitle). One save at a time,
// in order: the document and its kept undo steps (the editor's newest; storage/ fits them in the 40 MB). A failure (a
// full device, 40 MB) is said with its reason and the work stays in memory: the next change, Ctrl+S or « Réessayer »
// tries again.
//
// The preview the home lists (a WebP, 256 px; an animation's first frame) is made when the work is left — the editor
// closed, the app gone, the panel hidden or closed (`settle`) —, once its save is written, never at each save: the
// editing never waits for it, a save never waits for it. Its render starts at once, from the editor's last handle
// (React detaches it before this hook's clean-up), so that the renderer keeps what it draws with until it is done. A
// project opened without a fresh preview gets one when it is left, even unchanged.
import { useCallback, useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { DrawDocument, Snapshot } from '@slopesque/draw';
import type { DrawBlobs, DrawEditorHandle } from '../editor';
import { asStorageError, type ProjectStore, type StorageError, type Work } from './storage';

export const SAVE_DELAY_MS = 1000;
export const PREVIEW_SIDE = 256;

export type SaveState = { kind: 'saved' } | { kind: 'saving' } | { kind: 'failed'; message: string };

/** The saving state as a small source apart from the editor's component: only the title reads it
 *  (`useSyncExternalStore`), so a step of the editor does not render the editor again; a state equal to the current one
 *  tells nobody. */
export interface SaveStatus {
  get(): SaveState;
  set(next: SaveState): void;
  subscribe(listener: () => void): () => void;
}

const SAVED: SaveState = { kind: 'saved' };
const SAVING: SaveState = { kind: 'saving' };

export function createSaveStatus(): SaveStatus {
  let state = SAVED;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next) {
      if (
        next.kind === state.kind &&
        (next.kind !== 'failed' || (state.kind === 'failed' && next.message === state.message))
      )
        return;
      state = next;
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** The project's preview, its render started now (undefined: the editor can't render it, the old one kept). */
export function previewOf(handle: DrawEditorHandle): Promise<Blob | undefined> {
  try {
    const first = handle.document().timeline?.frames[0]?.id ?? null;
    return handle
      .still({ maxSide: PREVIEW_SIDE, type: 'image/webp', quality: 0.8, frame: first })
      .catch(() => undefined);
  } catch {
    return Promise.resolve(undefined);
  }
}

/** The editor's handle now, or the last one seen (React detaches it before the clean-ups that save). */
const handleOf = (handle: RefObject<DrawEditorHandle | null>, last: RefObject<DrawEditorHandle | null>) =>
  handle.current ?? last.current;

export interface SaverOptions {
  /** The kept preview is not the last save's (none yet, or older): one is made when the work is left. */
  stale?: boolean;
  /** A save failed as the editor went (nothing left to show it): why. */
  onLost?: (failure: StorageError) => void;
}

export function useSaver(
  store: ProjectStore,
  id: string,
  handle: RefObject<DrawEditorHandle | null>,
  { stale = false, onLost }: SaverOptions = {},
) {
  const [status] = useState(createSaveStatus);
  const pending = useRef<Work | null>(null);
  const timer = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const due = useRef(stale);
  const last = useRef<DrawEditorHandle | null>(null);

  /** Saves what changed (now), after the save running; resolves once it is written: null, or why it failed (the
   *  work then kept for the next try). Nothing to save: null, after the save running. */
  const flush = useCallback((): Promise<StorageError | null> => {
    clearTimeout(timer.current);
    const run = chain.current.then(async () => {
      const work = pending.current;
      if (!work) return null;
      pending.current = null;
      status.set(SAVING);
      try {
        await store.save(id, work);
        status.set(pending.current ? SAVING : SAVED);
        return null;
      } catch (e) {
        pending.current ??= work; // kept in memory: tried again at the next change, Ctrl+S or « Réessayer »
        const failure = asStorageError(e);
        status.set({ kind: 'failed', message: failure.message });
        return failure;
      }
    });
    chain.current = run;
    return run;
  }, [store, id, status]);

  /** The work left: what changed saved, then its preview made when it is due (its render started at once); resolves
   *  with the save's failure, or null. A preview that can't be made or kept is made the next time. */
  const settle = useCallback((): Promise<StorageError | null> => {
    const shown = handleOf(handle, last);
    const picture = due.current && shown ? previewOf(shown) : null;
    if (picture) due.current = false;
    const run = flush().then(async failure => {
      const blob = picture && (await picture);
      if (failure || !blob || pending.current) {
        if (picture) due.current = true;
        return failure;
      }
      await store.preview(id, blob).catch(() => (due.current = true));
      return null;
    });
    chain.current = run;
    return run;
  }, [flush, handle, store, id]);

  /** A step of the editor: saved 1 s after the last one; its preview due. */
  const change = useCallback(
    (doc: DrawDocument, blobs: DrawBlobs, past: readonly Snapshot[]) => {
      pending.current = { doc, blobs, past };
      due.current = true;
      status.set(SAVING);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush, status],
  );

  const leave = useEffectEvent((gone: boolean) => {
    const done = settle();
    if (gone) void done.then(failure => failure && onLost?.(failure));
  });
  useEffect(() => {
    last.current = handle.current; // the editor mounted: its handle, set before this effect, lives as long as it
    const hide = () => leave(false);
    const hidden = () => {
      if (document.visibilityState === 'hidden') leave(false);
    };
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', hidden);
      leave(true); // closed, or the app gone: what changed is saved, its preview made
    };
  }, [handle]);

  return { status, change, flush, settle };
}
