// The extension's sound (openspec add-sound-player, design.md decision 3): the messages between a frame's bridge
// (apps/extension/src/media-bridge.js) and the panel, over a runtime.connect port. The panel validates every message
// of a frame with `mediaFrameMessage` (bounded strings, closed states) and sends only `mediaCommand`.
import { z } from 'zod';
import { MEDIA_COMMANDS, MEDIA_LIMITS as L, MEDIA_STATES } from './media-wire.js';

const link = z.object({
  name: z.string().max(L.name).nullable(),
  depth: z.number().int().min(0).max(L.depth),
  origin: z.string().max(L.origin),
});

/** A frame's word: `media` null while nothing played there yet (a named frame's hello). */
export const mediaFrameMessage = z.object({
  link,
  title: z.string().max(L.title),
  site: z.string().max(L.site),
  media: z.object({ state: z.enum(MEDIA_STATES), audible: z.boolean() }).nullable(),
});
export type MediaFrameMessage = z.infer<typeof mediaFrameMessage>;

/** The panel's: play or pause the frame's media, or the master gain (0 to 1) applied to it. */
export const mediaCommand = z.discriminatedUnion('type', [
  z.object({ type: z.literal('command'), command: z.enum(MEDIA_COMMANDS) }),
  z.object({ type: z.literal('gain'), gain: z.number().min(0).max(1) }),
]);
export type MediaCommand = z.infer<typeof mediaCommand>;
