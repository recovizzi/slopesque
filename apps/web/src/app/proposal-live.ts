// The room's `proposal` event (openspec: add-proposals-app, « Propositions en direct »), not numbered and not kept, like
// `effect`: net.ts hands each one here, the Propositions app (its list) and its live proposition (the
// reader, the image viewer) listen; a missed event is not replayed, a reconnection reloads its list).
import type { ProposalEvent } from '@slopesque/shared';

type Listener = (e: ProposalEvent) => void;
const listeners = new Set<Listener>();

/** Listens to the room's proposition events; the returned function stops it. */
export function onProposal(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const emitProposal = (e: ProposalEvent) => listeners.forEach(l => l(e));
