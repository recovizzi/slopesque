// The chat's commands (openspec: chat-activity, Commandes du chat), in the order of the « / » list. A command is added
// here, in its own file (registry.ts says what it declares); nothing else lists them.
import type { Vote } from '@slopesque/engines';
import type { MessageView, RoomState } from '@slopesque/shared';
import type { Suggestion } from '../../../lib/emoji';
import { activity } from './activity';
import { apps } from './apps';
import { credit } from './credit';
import { effect } from './effect';
import * as registry from './registry';
import type { CommandContext, CommandOutcome } from './registry';
import { host, kick } from './room';

export type { CommandOutcome, CommandWindow, Sending } from './registry';
export { screamEmoji } from './effect';

export const COMMANDS: readonly registry.Command[] = [activity, apps, host, credit, kick, effect];

/** A vote is running in the chat (its card has no result yet): another can't start (the server's Votes.launch). */
export const voteRunning = (messages: readonly MessageView[]) =>
  messages.some(m => m.kind === 'vote' && !(m.data?.vote as Vote | undefined)?.result);

/** What the commands read of the room, for me, at the server's time `now` (openspec: update-chat-commands, decision
 *  10). */
export const contextOf = (room: RoomState, me: string, now: number): CommandContext => ({
  members: room.members,
  me,
  host: room.hostId === me,
  hostId: room.hostId,
  activity: room.activity,
  now,
  voting: voteRunning(room.chat.messages),
  cards: { round: room.cards.round, late: room.cards.late },
  played: { seats: room.cards.settings, diskMode: { ...room.disk.rules, ...room.disk.pending }.mode },
});

/** `/word the rest`: the command's id (null: unknown), the word as typed, the rest. */
export function parseCommand(text: string) {
  const { word, arg } = registry.splitCommand(text);
  return { name: registry.findCommand(COMMANDS, word)?.id ?? null, word, arg };
}
export const commandSuggestions = (draft: string, ctx: CommandContext): Suggestion[] | null =>
  registry.commandSuggestions(COMMANDS, draft, ctx);
export const argSuggestions = (draft: string, ctx: CommandContext) => registry.argSuggestions(COMMANDS, draft, ctx);
export const isComplete = (draft: string, ctx: CommandContext) => registry.isComplete(COMMANDS, draft, ctx);
export const runCommand = (text: string, ctx: CommandContext): CommandOutcome =>
  registry.runCommand(COMMANDS, text, ctx);
