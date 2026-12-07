// A Socket.IO connection of a test player, as the built extension would make it: the protocol of the shared package
// and the version of the built manifest (the server refuses an extension older than its minimum).
import fs from 'node:fs';
import path from 'node:path';
import { PROTOCOL_VERSION } from '@slopesque/shared';
import { io } from 'socket.io-client';
import { ROOT, SERVER } from './lib.mjs';

const EXTENSION_VERSION = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'apps/extension/dist/extension/manifest.json'), 'utf8'),
).version;

/** A connection with the account of `code`, in the room `key` (its first state read: `after: null`). */
export async function socketAs(code, key) {
  const s = io(SERVER, {
    auth: { code, protocol: PROTOCOL_VERSION, version: EXTENSION_VERSION },
    transports: ['websocket'],
    forceNew: true,
  });
  await new Promise(r => s.once('hello', r));
  const joined = await s.emitWithAck('room:join', { key, after: null });
  if (!joined.ok) throw new Error(joined.error);
  return s;
}

/** A connection of the player's own account (the code read from his panel's device storage), in the room `key`. */
export async function connectAs(P, key) {
  const { 'slp-device': device } = await P.sw.evaluate(() => chrome.storage.local.get('slp-device'));
  return socketAs(device.code, key);
}
