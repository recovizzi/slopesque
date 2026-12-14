// The connection handshake: what the client sends in Socket.IO's `auth`, what the server says back, and why it ends a
// connection. Also the version comparison the server uses against the extension's version.
import { z } from 'zod';
import { accountCode } from './common.js';
import type { BookHosting } from './books.js';
import type { AccountView } from './room.js';

/** Sent in Socket.IO's `auth` (never in the address). */
export const handshakeSchema = z.object({
  code: accountCode,
  protocol: z.number().int(),
  /** The extension's version. */
  version: z.string().max(32).optional(),
});
/** « 0.10.2 » < « 0.11.0 »: versions compared number by number. */
export function versionBelow(a: string, b: string) {
  const x = a.split('.').map(n => parseInt(n, 10) || 0),
    y = b.split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  }
  return false;
}

/** The first version after `v` that may break what `v` speaks (semver: before 1.0, the next minor: 0.1.4 → 0.2.0;
 *  from 1.0, the next major: 1.4.2 → 2.0.0). A protocol change is released at such a version (pnpm release refuses
 *  less), so no extension below it speaks a protocol `v` doesn't. */
export function nextIncompatible(v: string) {
  const [major = 0, minor = 0] = v.split('.').map(n => parseInt(n, 10) || 0);
  return major === 0 ? `0.${minor + 1}.0` : `${major + 1}.0.0`;
}
/** The minimum a refusal for another protocol names to the extension at `extensionVersion` (openspec:
 *  update-protocol-v2): never a version it already has. The configured minimum when it is above `extensionVersion`
 *  (never at the protocol's check: an older extension is refused as `outdated` first), else the first incompatible
 *  version after `extensionVersion` (the earliest that can speak another protocol). Before the release that raises
 *  the minimum, the published 0.1.0 reads « 0.2.0 ». */
export const protocolMinimum = (extensionVersion: string, configured: string) =>
  versionBelow(extensionVersion, configured) ? configured : nextIncompatible(extensionVersion);

/** Why the server refuses or ends a connection (the panel shows the French text it maps to). */
export type FatalReason = 'protocol' | 'outdated' | 'code' | 'retired' | 'limited' | 'replaced'; // outdated: the extension is older than the server accepts

/** What the server says right after a connection is accepted. */
export interface Hello {
  account: AccountView;
  serverTime: number;
  insecure: boolean;
  server: ServerVersions;
  /** Ma Petite Histoire's publication (add-book-app): null when this server publishes no books. */
  books: BookHosting | null;
}
/** What the server says of the versions, in `hello` and with a refusal for the extension's version (`outdated`,
 *  `protocol`): its own, its protocol's, the oldest extension it accepts, the latest release to download. */
export interface ServerVersions {
  version: string;
  protocol: number;
  minExtension: string;
  downloadUrl: string;
}
/** After a refusal for another protocol, which side is behind (openspec: update-protocol-v2, decision 7): the server
 *  when its protocol is older than mine (« Le serveur n'est pas encore à jour »), else this extension (« Mets
 *  l'extension à jour »). */
export const behindSide = (server: number, mine: number): 'server' | 'extension' =>
  server < mine ? 'server' : 'extension';
