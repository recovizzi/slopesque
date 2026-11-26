// The connection handshake: what the client sends in Socket.IO's `auth`, what the server says back, and why it ends a
// connection. Also the version comparison the server uses against the extension's version.
import { z } from 'zod';
import type { AccountView } from './room.js';

/** Sent in Socket.IO's `auth` (never in the address). */
export const handshakeSchema = z.object({
  code: z.string().min(1).max(64),
  protocol: z.number().int(),
  version: z.string().max(32).optional(),
}); // version: the extension's
/** « 0.10.2 » < « 0.11.0 »: versions compared number by number. */
export function versionBelow(a: string, b: string) {
  const x = a.split('.').map(n => parseInt(n, 10) || 0),
    y = b.split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  }
  return false;
}
export type Handshake = z.infer<typeof handshakeSchema>;

/** Why the server refuses or ends a connection (the panel shows the French text it maps to). */
export type FatalReason = 'protocol' | 'outdated' | 'code' | 'retired' | 'limited' | 'replaced'; // outdated: the extension is older than the server accepts

/** What the server says right after a connection is accepted. */
export interface Hello {
  account: AccountView;
  protocol: number;
  serverTime: number;
  insecure: boolean;
  server: ServerVersions;
}
/** What the server says of the versions: its own, the oldest extension it accepts, the latest release to download. */
export interface ServerVersions {
  version: string;
  minExtension: string;
  download: string;
}
