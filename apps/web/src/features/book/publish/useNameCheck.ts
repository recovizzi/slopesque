// The name of the address checked while it is typed (book-publish « Choisir le nom de l'adresse », « Règles du nom »;
// F-145j, T-195b, TS-PUB-03, TS-PUB-04): folded and judged here first by the model (too short, too long, reserved: no
// question to the server), then asked to the server after a pause in the typing (`book:check-name`, 30 a minute:
// free, or taken by a book online — my own book's name is free for it). A refusal of the server (too many checks, no
// connection) is said and asked again a little later, the field still usable — at once when the connection comes back.
import { checkPublishName } from '@slopesque/book';
import type { BookNameReason } from '@slopesque/shared';
import { useEffect, useState } from 'react';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { NAME_REASONS } from './words';

export type NameCheck =
  | { kind: 'checking'; name: string }
  | { kind: 'free'; name: string }
  | { kind: 'refused'; name: string; reason: BookNameReason }
  /** The server could not say (its words): asked again later. */
  | { kind: 'unknown'; name: string; message: string };

/** The pause in the typing before the server is asked. */
export const CHECK_PAUSE_MS = 400;
/** A check the server refused is asked again after this. */
export const CHECK_AGAIN_MS = 15_000;

type Answer = Exclude<NameCheck, { kind: 'checking' }> & { round: number };

/** `typed` folded and judged; `bookId`: the book's id on the server (its own name is free for it). `recheck`: the
 *  server asked again (a name taken meanwhile). */
export function useNameCheck(typed: string, bookId: string | null): { check: NameCheck; recheck(): void } {
  const local = checkPublishName(typed);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [round, setRound] = useState(0);
  const name = local.name;
  const ask = local.ok;
  // the connection back: asked again at once (offline, the server is asked anyway: its refusal says why)
  const online = useStore(s => s.conn === 'ok');
  useEffect(() => {
    if (!ask) return;
    let live = true,
      again: ReturnType<typeof setTimeout> | undefined;
    const pause = setTimeout(() => {
      void request('book:check-name', { name, bookId }).then(r => {
        if (!live) return;
        if (!r.ok) {
          setAnswer({ kind: 'unknown', name, message: r.error, round });
          again = setTimeout(() => setRound(n => n + 1), CHECK_AGAIN_MS);
        } else if (r.value.ok) setAnswer({ kind: 'free', name: r.value.name, round });
        else setAnswer({ kind: 'refused', name: r.value.name, reason: r.value.reason, round });
      });
    }, CHECK_PAUSE_MS);
    return () => {
      live = false;
      clearTimeout(pause);
      clearTimeout(again);
    };
  }, [ask, name, bookId, round, online]);
  const recheck = () => setRound(n => n + 1);
  if (!local.ok) return { check: { kind: 'refused', name, reason: NAME_REASONS[local.reason] }, recheck };
  const fresh = answer?.name === name && answer.round === round;
  return { check: fresh ? answer : { kind: 'checking', name }, recheck };
}
