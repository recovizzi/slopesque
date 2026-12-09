// What the server emits on a Socket.IO connection, by event name (types only: the names and payloads are the protocol's,
// the views and events of `protocol/` are pinned by protocol-views.test.ts). The intents the client sends are `intents`.
import type {
  EffectView,
  FatalReason,
  Hello,
  ProposalEvent,
  RoomState,
  SequencedEvent,
  ServerVersions,
} from './protocol/index.js';

export interface ServerEvents {
  /** Once the connection is accepted. */
  hello: (hello: Hello) => void;
  /** The connection ends and will not be retried (its code was replaced…). */
  fatal: (fatal: { reason: FatalReason }) => void;
  /** A numbered room event (`sequence`: a gap makes the client join again). */
  event: (event: SequencedEvent) => void;
  /** The room's full state, after a change behind its back (the console). */
  state: (state: RoomState) => void;
  /** The console deleted the room. */
  'room-gone': (gone: { key: string }) => void;
  /** An effect to play at once, not kept (outside the numbered events). */
  effect: (effect: EffectView) => void;
  /** The Propositions' live list, not kept either. */
  proposal: (event: ProposalEvent) => void;
}

/** `data` of the error a refused handshake carries (`connect_error`): why, and the versions when it is about them. */
export interface ConnectRefusal extends Partial<ServerVersions> {
  reason: FatalReason | 'server';
  /** The extension's own version, when it was refused for it. */
  extensionVersion?: string | null;
}
