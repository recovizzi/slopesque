// The chat's commands (openspec: chat-activity, Commandes du chat), in the order of the « / » list. A command is added
// here, in its own file (registry.ts says what it declares); nothing else lists them.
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
export { commandContext, contextOf, voteRunning } from './context';

export const COMMANDS: readonly registry.Command[] = [activity, apps, host, credit, kick, effect];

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
