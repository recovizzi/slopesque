// Pieces shared by several domains of the protocol: the GIF link and its schema. Not re-exported as a whole
// (only `gifUrl` is public, from protocol.ts).
import { z } from 'zod';

/** A GIF sent or kept: a link to its provider, https on KLIPY or GIPHY only (never javascript:, data:, nor a tracker). */
export const gifUrl = z
  .url()
  .refine(u => /^https:\/\/([a-z0-9-]+\.)*(klipy\.com|giphy\.com)\//i.test(u), 'Lien de GIF refusé.');
/** A GIF as an intent carries it. */
export const gifRef = z.object({
  id: z.string().max(64),
  provider: z.string().max(16),
  url: gifUrl,
  w: z.number().int(),
  h: z.number().int(),
  title: z.string().max(200),
});
