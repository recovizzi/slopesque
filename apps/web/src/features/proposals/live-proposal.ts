// A proposition read in full and followed live (openspec: add-proposals-app, « Lire une proposition »): fetched
// (`proposal:get`) while `active`, fetched again when it is edited, its rating changed in place, gone once removed.
// The reader and the image viewer's source `proposal` each follow theirs.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ProposalView } from '@slopesque/shared';
import { onProposal } from '../../app/proposal-live';
import { request } from '../../app/net';

/** Nothing yet (null), the proposition, why it could not be read, or gone (removed). */
export type LiveProposal = { view: ProposalView } | { error: string } | 'gone' | null;

/** The proposition, once read and still there. */
export const viewOf = (l: LiveProposal) => (l && typeof l === 'object' && 'view' in l ? l.view : null);

/** The proposition `id` of the room I'm in, while `active` (the room it is of), and a setter (my rating shown). */
export function useLiveProposal(id: number, active: boolean) {
  const [loaded, setLoaded] = useState<LiveProposal>(null);
  const turn = useRef(0);
  const fetchIt = useEffectEvent(() => {
    const at = ++turn.current;
    void request('proposal:get', { id }).then(r => {
      if (at === turn.current) setLoaded(r.ok ? { view: r.value } : { error: r.error });
    });
  });
  const removed = useEffectEvent(() => setLoaded('gone'));
  useEffect(() => {
    if (!active) return;
    fetchIt();
    return onProposal(e => {
      if (e.type === 'removed' && e.id === id) removed();
      else if (e.type === 'edited' && e.card.id === id) fetchIt();
      else if (e.type === 'rated' && e.id === id)
        setLoaded(l => {
          const view = viewOf(l);
          return view ? { view: { ...view, rating: e.rating } } : l;
        });
    });
  }, [active, id]);
  return [loaded, setLoaded] as const;
}
