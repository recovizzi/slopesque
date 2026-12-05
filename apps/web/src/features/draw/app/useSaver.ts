// Saving a project (openspec add-draw-app, « Enregistrement »): by itself 1 s after the last change, when the panel
// hides or closes (`pagehide`, the page hidden), when the editor closes or the app goes, and at once on Ctrl+S or
// « Réessayer » (`flush`). No button: the state is said under the project's name (ProjectTitle). One save at a time,
// in order: the document and its kept undo steps (the editor's newest; storage/ fits them in the 40 MB), its thumbnail
// (WebP, 256 px) from the editor's handle. A failure (a full device, 40 MB) is said with its reason and the work stays
// in memory: the next change, Ctrl+S or « Réessayer » tries again.
import { useCallback, useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { DrawDocument, Snapshot } from '@slopesque/draw';
import type { DrawBlobs, DrawEditorHandle } from '../editor';
import { asStorageError, type ProjectStore, type StorageError, type Work } from './storage';

export const SAVE_DELAY_MS = 1000;
export const THUMB_SIDE = 256;

export type SaveState = { kind: 'saved' } | { kind: 'saving' } | { kind: 'failed'; message: string };

/** The project's thumbnail, or undefined (the one kept) when the editor can't render. */
async function thumbOf(handle: DrawEditorHandle | null) {
  try {
    return await handle?.still({ maxSide: THUMB_SIDE, type: 'image/webp', quality: 0.8, frame: null });
  } catch {
    return undefined;
  }
}

/** `unsaved`: what to save once the editor can render it (a project just made, without its thumbnail yet). */
export function useSaver(
  store: ProjectStore,
  id: string,
  handle: RefObject<DrawEditorHandle | null>,
  unsaved: Work | null = null,
) {
  const [state, setState] = useState<SaveState>({ kind: 'saved' });
  const pending = useRef<Work | null>(unsaved);
  const timer = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  /** Saves what changed (now), after the save running; resolves once it is written: null, or why it failed (the
   *  work then kept for the next try). Nothing to save: null, after the save running. */
  const flush = useCallback((): Promise<StorageError | null> => {
    clearTimeout(timer.current);
    const run = chain.current.then(async () => {
      const work = pending.current;
      if (!work) return null;
      pending.current = null;
      setState({ kind: 'saving' });
      try {
        await store.save(id, work, await thumbOf(handle.current));
        setState(pending.current ? { kind: 'saving' } : { kind: 'saved' });
        return null;
      } catch (e) {
        pending.current ??= work; // kept in memory: tried again at the next change, Ctrl+S or « Réessayer »
        const failure = asStorageError(e);
        setState({ kind: 'failed', message: failure.message });
        return failure;
      }
    });
    chain.current = run;
    return run;
  }, [store, id, handle]);

  /** A step of the editor: saved 1 s after the last one. */
  const change = useCallback(
    (doc: DrawDocument, blobs: DrawBlobs, past: readonly Snapshot[]) => {
      pending.current = { doc, blobs, past };
      setState({ kind: 'saving' });
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  const leave = useEffectEvent(() => void flush());
  useEffect(() => {
    const gone = () => leave();
    const hidden = () => {
      if (document.visibilityState === 'hidden') leave();
    };
    window.addEventListener('pagehide', gone);
    document.addEventListener('visibilitychange', hidden);
    if (pending.current) timer.current = window.setTimeout(gone, SAVE_DELAY_MS); // the work given at the start
    return () => {
      window.removeEventListener('pagehide', gone);
      document.removeEventListener('visibilitychange', hidden);
      leave(); // closed, or the app gone: what changed is saved
    };
  }, []);

  return { state, change, flush };
}
