// A download being made (spec « Tout se fabrique dans le panneau », F-122, T-104): the book's pending changes written,
// then its file made with its progress (« Préparation des pages (6/14)… »), stoppable (« Annuler »: nothing saved),
// saved by the browser, and the book kept as a version (« EPUB du 14 déc. »). One at a time per output; stopped when
// the output goes (the window closed).
import { useEffect, useRef, useState } from 'react';
import type { MadeFile, OutputContext } from '../export';
import { outputVersionName, useFinish } from './context';

export type Making =
  | { kind: 'idle' }
  | { kind: 'running'; label: string; done: number; total: number }
  | { kind: 'failed'; message: string }
  | { kind: 'saved'; name: string; bytes: number };

export interface MakeOrder {
  /** What the progress says: « Préparation des pages ». */
  label: string;
  /** What the version is named after: « EPUB » → « EPUB du 14 déc. ». */
  version: string;
  make(ctx: OutputContext): Promise<MadeFile>;
  /** What follows the file handed to the browser (never when it was stopped before). */
  saved?(): Promise<void>;
}

/** Said when a file could not be made and the reason is not ours to say. */
export const MAKE_FAILED = 'Le fichier ne s’est pas fait : réessaie.';

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

export function useMaking() {
  const finish = useFinish();
  const [state, setState] = useState<Making>({ kind: 'idle' });
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

  const make = async (order: MakeOrder) => {
    stop.current?.abort();
    const ctl = new AbortController();
    stop.current = ctl;
    const at = new Date();
    setState({ kind: 'running', label: order.label, done: 0, total: 0 });
    try {
      await finish.ready();
      const ctx = finish.output({
        signal: ctl.signal,
        progress: (done, total) => {
          if (!ctl.signal.aborted) setState({ kind: 'running', label: order.label, done, total });
        },
      });
      const file = await order.make(ctx);
      ctl.signal.throwIfAborted();
      finish.save(file);
      setState({ kind: 'saved', name: file.name, bytes: file.blob.size });
      await order.saved?.();
      await finish.keepVersion(outputVersionName(order.version, at), 'export');
    } catch (e) {
      if (isAbort(e) || ctl.signal.aborted) return setState({ kind: 'idle' });
      setState({ kind: 'failed', message: e instanceof Error && e.message ? e.message : MAKE_FAILED });
    } finally {
      if (stop.current === ctl) stop.current = null;
    }
  };

  const cancel = () => {
    stop.current?.abort();
    stop.current = null;
    setState({ kind: 'idle' });
  };

  return { state, make: (order: MakeOrder) => void make(order), cancel };
}

/** « Préparation des pages (6/14)… ». */
export const progressText = (m: Extract<Making, { kind: 'running' }>) =>
  m.total ? `${m.label} (${m.done}/${m.total})…` : `${m.label}…`;
