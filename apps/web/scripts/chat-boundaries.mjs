// Check 16 of check-source.mjs: the chat's line code names no feature that puts a line in the chat. Its lines — the
// list (features/chat/messages/) and its rules (features/chat/model.ts) — draw a kind's own line, or a player's message
// with its kind's content, through the registry of the kinds (features/chat/messages/lines.ts): each feature declares
// its kind in its own module, which the shell loads (app/chat-lines.ts). Outside features/chat/, the line code imports
// only the field's windows it reuses (CHAT_MAY), besides the shell, design/, lib/ and the packages. A test may reach
// another feature.
import { importsOf } from './draw-boundaries.mjs';

const CHAT = 'features/chat/';
const LINE_CODE = [`${CHAT}messages/`, `${CHAT}model.ts`];
/** The features the line code may import: the chat's field's windows (the emoji picker, the link menu, the GIF
 *  favourites' star), which put no line in the chat. */
const CHAT_MAY = ['features/pickers/'];

/** The problems of `files` (paths relative to src/), `read(file)` giving a file's text. */
export function chatBoundaryProblems(files, read) {
  const out = [];
  for (const f of files) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f) || !LINE_CODE.some(p => f.startsWith(p))) continue;
    for (const { line, target } of importsOf(f, read(f))) {
      if (!target?.startsWith('features/') || [CHAT, ...CHAT_MAY].some(p => `${target}/`.startsWith(p))) continue;
      out.push(
        `${f}:${line}: imports ${target}: the chat's lines name no other feature; a kind of line is declared by its feature (registerChatLine, features/chat/messages/lines.ts) and loaded by app/chat-lines.ts`,
      );
    }
  }
  return out;
}
