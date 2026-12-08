// The extension icon's badge (openspec add-unread-badge, « Bulle de l'icône »): what the service worker asks the server
// over HTTP while the panel is closed (POST /api/unread, the code in the body, never in the address), and its answer.
import { z } from 'zod';
import { accountCode } from './common.js';
import type { Ack } from './intents.js';

/** The device's code, the room open last on it, the last message id the panel saw there. */
export const unreadQuerySchema = z.object({
  code: accountCode,
  room: z.string().min(1).max(32),
  after: z.number().int().min(0),
});
export type UnreadQuery = z.infer<typeof unreadQuerySchema>;

/** The players' messages after `after` that are not mine (`count`), those of them that mention the asking account
 *  (`mentionCount`), each up to UNREAD_CAP, and whether the room's activity is not the Chat (`inGame`, read by the « Hors
 *  jeux » setting). The badge itself is the shared rule's, applied by the service worker (unread.ts, unreadBadge). */
export interface UnreadAnswer {
  count: number;
  mentionCount: number;
  inGame: boolean;
}
export type UnreadResult = Ack<UnreadAnswer>;
