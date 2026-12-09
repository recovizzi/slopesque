// What the commands read of the room (openspec: update-chat-commands, decision 10): built from a room for me at a time
// (contextOf: pure), or now, from the store (commandContext: what the chat's field reads as it is typed and sent).
import type { MessageView, RoomState } from '@slopesque/shared';
import { serverNow } from '../../../app/clock';
import { useStore } from '../../../app/store';
import { openVote } from '../../../lib/message-data';
import type { CommandContext } from './registry';

/** A vote is running in the chat (its card has no result yet): another can't start (the server's Votes.launch). */
export const voteRunning = (messages: readonly MessageView[]) => !!openVote(messages);

/** What the commands read of the room, for me, at the server's time `now`. */
export const contextOf = (room: RoomState, me: string, now: number): CommandContext => ({
  members: room.members,
  me,
  host: room.host === me,
  hostId: room.host,
  activity: room.activity,
  now,
  voting: voteRunning(room.chat.messages),
  cards: { playing: room.cards.playing, late: room.cards.late },
  played: { seats: room.cards.settings, diskMode: { ...room.disk.rules, ...room.disk.pending }.mode },
});

/** The commands' context now: the room as the store has it, at the server's time (my clock corrected by the measured
 *  skew); null outside a room. */
export function commandContext() {
  const st = useStore.getState();
  return st.room ? contextOf(st.room, st.account?.id ?? '', serverNow()) : null;
}
