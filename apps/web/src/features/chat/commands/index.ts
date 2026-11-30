// The chat's commands (openspec: chat-activity, Commandes du chat), in the order of the « / » list. A command is added
// here, in its own file (registry.ts says what it declares); nothing else lists them.
import type { RoomState } from '@slopesque/shared';
import type { Suggestion } from '../../../lib/emoji';
import { activity } from './activity';
import { credit } from './credit';
import { effect } from './effect';
import * as registry from './registry';
import type { CommandContext, CommandOutcome } from './registry';
import { host, kick } from './room';

export type { CommandOutcome, CommandWindow, Sending } from './registry';
export { screamEmoji } from './effect';

export const COMMANDS: readonly registry.Command[] = [activity, host, credit, kick, effect];

/** What the commands read of the room, for me. */
export const contextOf = (room: RoomState, me: string): CommandContext => ({
  members: room.members,
  me,
  host: room.hostId === me,
  activity: room.activity.activity,
});

/** `/word the rest`: the command's id (null: unknown), the word as typed, the rest. */
export function parseCommand(text: string) {
  const { word, arg } = registry.splitCommand(text);
  return { name: registry.findCommand(COMMANDS, word)?.id ?? null, word, arg };
}
export const commandSuggestions = (draft: string): Suggestion[] | null => registry.commandSuggestions(COMMANDS, draft);
export const argSuggestions = (draft: string, ctx: CommandContext) => registry.argSuggestions(COMMANDS, draft, ctx);
export const isComplete = (draft: string, ctx: CommandContext) => registry.isComplete(COMMANDS, draft, ctx);
export const runCommand = (text: string, ctx: CommandContext): CommandOutcome =>
  registry.runCommand(COMMANDS, text, ctx);
