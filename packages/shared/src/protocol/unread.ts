// The extension icon's badge (openspec add-unread-badge, « Bulle de l'icône »): what the service worker asks the server
// over HTTP while the panel is closed (POST /api/unread, the code in the body, never in the address), and its answer.
import { z } from 'zod';
import type { Ack } from './intents.js';

/** The device's code, the room open last on it, the last message id the panel saw there. */
export const unreadQuerySchema = z.object({
  code: z.string().min(1).max(64),
  room: z.string().min(1).max(32),
  since: z.number().int().min(0),
});
export type UnreadQuery = z.infer<typeof unreadQuerySchema>;

/** The players' messages after `since` that are not mine (up to UNREAD_CAP). */
export type UnreadResult = Ack<{ count: number }>;
