// Sending a picture to the server: what it is for, its checks and its reduction on the device, then the ticket and the file.
import type { Intent, UploadResult } from '@slopesque/shared';
import { request } from './net';
import { fits, heavyAsItIs, heavyRefusal, reduceImage, refusal, sniffFile } from '../lib/image-file';

/** What a picture sent is for (the server's usages: its format, its bucket, its life). */
export type UploadUsage = Intent<'media:get-ticket'>['usage'];
/** Sends a picture: its format read from its bytes (refused by name), a still picture above 4096 px reduced and one
 *  above 50 MB compressed on the device (lib/image-file.ts; refused for its weight when it can't be), a ticket over the WebSocket, then the file as the body of POST /api/media (the server converts
 *  it for its usage and keeps one copy per file). */
export async function upload(usage: UploadUsage, file: Blob): Promise<UploadResult> {
  const sniffed = await sniffFile(file);
  const refused = refusal(sniffed);
  if (refused) return { ok: false, error: refused };
  const asItIs = heavyAsItIs(file, sniffed);
  if (asItIs) return { ok: false, error: asItIs };
  const body = await reduceImage(file, sniffed); // reduced, compressed past the limit (update-image-formats)
  if (!fits(body)) return { ok: false, error: heavyRefusal(file.size) };
  const t = await request('media:get-ticket', { usage });
  if (!t.ok) return t;
  return postMedia(t.value, body);
}

/** The file sent with its upload ticket (media:get-ticket, deck:get-ticket): the server's answer. */
export async function postMedia(t: { ticket: string; url: string }, body: Blob): Promise<UploadResult> {
  try {
    const r = await fetch(t.url, {
      method: 'POST',
      headers: { 'x-ticket': t.ticket, 'content-type': body.type || 'application/octet-stream' },
      body,
    });
    return await r.json();
  } catch {
    return { ok: false, error: 'Envoi impossible : le serveur ne répond pas.' };
  }
}
