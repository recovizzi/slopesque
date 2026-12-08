// Reading a page for a player (link previews): http(s) only, never an internal address (checked when the connection
// is made, on the very address connected to, for each of at most 3 redirects), 3 s and a size cap (openspec:
// chat-activity, Aperçu des liens — SSRF).
import { lookup as dnsLookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net, { type LookupFunction } from 'node:net';
import { Readable } from 'node:stream';
import zlib from 'node:zlib';
import { privateIp } from './private-ip.js';

export { privateIp };

/** What a fetch depends on from the network, replaceable by a test. */
export interface FetchDeps {
  resolve: (host: string, options: object) => Promise<{ address: string; family: number }[]>;
  isInternal: (ip: string) => boolean;
}
const NETWORK: FetchDeps = {
  resolve: (host, options) => dnsLookup(host, { ...options, all: true }),
  isInternal: privateIp,
};

/** The name resolution of the connection itself: the address connected to is the address checked, so an answer that
 * changes between a check and a connection reaches nothing. */
function guardedLookup(deps: FetchDeps): LookupFunction {
  return (host, options, done) => {
    deps.resolve(host, options).then(
      all => {
        const first = all[0];
        if (!first || all.some(a => deps.isInternal(a.address))) return done(new Error('internal address'), '', 4);
        if (options.all) done(null, all);
        else done(null, first.address, first.family);
      },
      (error: NodeJS.ErrnoException) => done(error, '', 4),
    );
  };
}

/** The names and forms no request is made to, before any name resolution. */
function allowed(u: URL) {
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (u.username || u.password) return false;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) return false;
  return !net.isIP(host) || !privateIp(host);
}

const HEADERS = (accept: string) => ({
  accept,
  'accept-encoding': 'gzip, deflate, br',
  'user-agent': 'Mozilla/5.0 (compatible; SlopesqueBot/1.0; +link preview)',
});

/** The answer's body, decoded as its `content-encoding` says. */
function decoded(res: http.IncomingMessage): Readable {
  switch ((res.headers['content-encoding'] ?? '').toLowerCase().trim()) {
    case 'gzip':
    case 'x-gzip':
      return res.pipe(zlib.createGunzip());
    case 'br':
      return res.pipe(zlib.createBrotliDecompress());
    case 'deflate':
      return res.pipe(zlib.createInflate());
    default:
      return res;
  }
}

/** One request, redirects left to the caller: the answer, or null when the request failed. */
function request(url: URL, accept: string, signal: AbortSignal, deps: FetchDeps) {
  return new Promise<http.IncomingMessage | null>(resolve => {
    const make = url.protocol === 'https:' ? https.request : http.request;
    const req = make(url, { headers: HEADERS(accept), signal, lookup: guardedLookup(deps), agent: false });
    req.once('response', resolve);
    req.once('error', () => resolve(null));
    req.end();
  });
}

/** The body of an answer up to `maxBytes` (what comes after is dropped), or null when the stream failed. */
async function readBody(res: http.IncomingMessage, maxBytes: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  const stream = decoded(res);
  stream.on('error', () => undefined);
  try {
    for await (const chunk of stream as AsyncIterable<Buffer>) {
      size += chunk.length;
      if (size > maxBytes) break;
      chunks.push(chunk);
    }
  } catch {
    return null;
  } finally {
    stream.destroy();
    res.destroy();
  }
  return Buffer.concat(chunks);
}

export async function safeFetch(
  url: string,
  opts: { maxBytes: number; accept: string; timeoutMs?: number },
  deps: FetchDeps = NETWORK,
): Promise<{ url: string; type: string; body: Buffer } | null> {
  let current = new URL(url);
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 3000);
  for (let hop = 0; hop <= 3; hop++) {
    if (!allowed(current)) return null;
    const res = await request(current, opts.accept, signal, deps);
    if (!res) return null;
    const status = res.statusCode ?? 0;
    if (status >= 300 && status < 400) {
      res.resume();
      const to = res.headers.location;
      if (!to) return null;
      current = new URL(to, current);
      continue;
    }
    if (status < 200 || status >= 300) {
      res.resume();
      return null;
    }
    const body = await readBody(res, opts.maxBytes);
    return body && { url: current.toString(), type: res.headers['content-type'] ?? '', body };
  }
  return null;
}
