// What a player's link may reach: the address checked is the address connected to, so a name that answers differently
// between a check and a connection reaches nothing; and the behaviour every legitimate page relies on.
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import zlib from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { safeFetch, type FetchDeps } from '../../src/external/safe-fetch.js';
import { privateIp } from '../../src/external/private-ip.js';

const hits: string[] = [];
let origin: http.Server;
let port = 0;

beforeAll(async () => {
  origin = http.createServer((req, res) => {
    hits.push(`${req.headers.host}${req.url}`);
    const url = req.url ?? '';
    if (url === '/ok') return void res.writeHead(200, { 'content-type': 'text/html' }).end('<p>hello</p>');
    if (url === '/to-ok') return void res.writeHead(302, { location: '/ok' }).end();
    if (url === '/loop') return void res.writeHead(302, { location: '/loop' }).end();
    if (url === '/to-other') return void res.writeHead(301, { location: `http://other.test:${port}/ok` }).end();
    if (url === '/no-location') return void res.writeHead(302).end();
    if (url === '/missing') return void res.writeHead(404).end('nope');
    if (url === '/big') return void res.writeHead(200).end(Buffer.alloc(5000, 97));
    if (url === '/gzip') return void res.writeHead(200, { 'content-encoding': 'gzip' }).end(zlib.gzipSync('zipped'));
    if (url === '/br')
      return void res.writeHead(200, { 'content-encoding': 'br' }).end(zlib.brotliCompressSync('brotli'));
    if (url === '/deflate')
      return void res.writeHead(200, { 'content-encoding': 'deflate' }).end(zlib.deflateSync('deflated'));
    if (url === '/stall') return void res.writeHead(200).write('start');
    if (url === '/broken') {
      res.writeHead(200, { 'content-length': '100' });
      return void res.write('abc', () => res.destroy());
    }
    res.writeHead(200).end(url);
  });
  await new Promise<void>(r => origin.listen(0, '127.0.0.1', r));
  port = (origin.address() as AddressInfo).port;
});
afterAll(() => {
  origin.closeAllConnections();
  origin.close();
});

/** Every name answers `answers[name]`, 127.0.0.1 when unlisted; only 127.0.0.1 is allowed (the local origin). */
function network(answers: Record<string, string[]> = {}, calls: string[] = []): FetchDeps {
  return {
    resolve: async host => {
      calls.push(host);
      return (answers[host] ?? ['127.0.0.1']).map(address => ({ address, family: address.includes(':') ? 6 : 4 }));
    },
    isInternal: ip => ip !== '127.0.0.1',
  };
}
const get = (url: string, deps = network(), opts: { maxBytes?: number; timeoutMs?: number } = {}) =>
  safeFetch(url, { maxBytes: opts.maxBytes ?? 1_000_000, accept: '*/*', timeoutMs: opts.timeoutMs }, deps);
const text = async (url: string, deps = network()) => (await get(url, deps))?.body.toString();

describe('the connection is the check', () => {
  it('refuses a name that resolves to an internal address, whatever the answer was before', async () => {
    hits.length = 0;
    const answers = [['93.184.216.34'], ['127.0.0.1']]; // public for a check made apart, internal for the connection
    const deps: FetchDeps = {
      resolve: async () => (answers.shift() ?? ['127.0.0.1']).map(address => ({ address, family: 4 })),
      isInternal: privateIp,
    };
    expect(
      await safeFetch(`http://rebind.test:${port}/ok`, { maxBytes: 1000, accept: '*/*', timeoutMs: 500 }, deps),
    ).toBeNull();
    expect(hits).toEqual([]);
  });

  it('resolves once per request: the address checked is the one connected to', async () => {
    const calls: string[] = [];
    expect(await text(`http://one.test:${port}/ok`, network({}, calls))).toBe('<p>hello</p>');
    expect(calls).toEqual(['one.test']);
  });

  it('refuses an answer where one address is internal, and a name that does not resolve', async () => {
    hits.length = 0;
    expect(await get(`http://mixed.test:${port}/ok`, network({ 'mixed.test': ['127.0.0.1', '10.0.0.1'] }))).toBeNull();
    expect(await get(`http://none.test:${port}/ok`, network({ 'none.test': [] }))).toBeNull();
    const failing: FetchDeps = { resolve: () => Promise.reject(new Error('ENOTFOUND')), isInternal: privateIp };
    expect(await get(`http://down.test:${port}/ok`, failing)).toBeNull();
    expect(hits).toEqual([]);
  });

  it('checks a redirect on its own connection', async () => {
    hits.length = 0;
    const deps = network({ 'other.test': ['10.0.0.1'] });
    expect(await get(`http://start.test:${port}/to-other`, deps)).toBeNull();
    expect(hits).toEqual([`start.test:${port}/to-other`]);
  });

  it('refuses the real internal addresses by default, written as names or literals', async () => {
    hits.length = 0;
    expect(await safeFetch(`http://127.0.0.1:${port}/ok`, { maxBytes: 1000, accept: '*/*' })).toBeNull();
    expect(await safeFetch(`http://[::1]:${port}/ok`, { maxBytes: 1000, accept: '*/*' })).toBeNull();
    expect(await safeFetch(`http://localhost:${port}/ok`, { maxBytes: 1000, accept: '*/*' })).toBeNull();
    expect(await safeFetch(`http://x.localhost:${port}/ok`, { maxBytes: 1000, accept: '*/*' })).toBeNull();
    expect(await safeFetch(`ftp://127.0.0.1:${port}/ok`, { maxBytes: 1000, accept: '*/*' })).toBeNull();
    expect(await safeFetch(`http://user:pw@127.0.0.1:${port}/ok`, { maxBytes: 1000, accept: '*/*' })).toBeNull();
    expect(hits).toEqual([]);
  });
});

describe('the ranges', () => {
  it('refuses the IPv6 link-local, site-local and IPv4-compatible ranges, and keeps the public ones', () => {
    for (const ip of ['fe80::1', 'fe90::1', 'febf::1', 'fec0::1', 'feff::1', '::', '::1', '::808:808', 'fc00::1'])
      expect(privateIp(ip), ip).toBe(true);
    for (const ip of ['2606:4700::1111', '2001:db8::1', 'fe00::1', '2a00::1']) expect(privateIp(ip), ip).toBe(false);
  });
});

describe('a legitimate page', () => {
  it('follows redirects, up to three', async () => {
    expect(await text(`http://a.test:${port}/to-ok`)).toBe('<p>hello</p>');
    const done = await get(`http://a.test:${port}/to-ok`);
    expect(done?.url).toBe(`http://a.test:${port}/ok`);
    expect(await get(`http://a.test:${port}/loop`)).toBeNull();
    expect(await get(`http://a.test:${port}/no-location`)).toBeNull();
  });

  it('gives the type, and null for a status that is not a success', async () => {
    expect((await get(`http://a.test:${port}/ok`))?.type).toBe('text/html');
    expect(await get(`http://a.test:${port}/missing`)).toBeNull();
  });

  it('cuts the body at the cap', async () => {
    const r = await get(`http://a.test:${port}/big`, network(), { maxBytes: 1000 });
    expect(r?.body.length).toBeLessThanOrEqual(1000);
    expect((await get(`http://a.test:${port}/big`))?.body.length).toBe(5000);
  });

  it('reads the compressed bodies a site may send', async () => {
    expect(await text(`http://a.test:${port}/gzip`)).toBe('zipped');
    expect(await text(`http://a.test:${port}/br`)).toBe('brotli');
    expect(await text(`http://a.test:${port}/deflate`)).toBe('deflated');
  });

  it('gives up after its time, and when the stream breaks', async () => {
    expect(await get(`http://a.test:${port}/stall`, network(), { timeoutMs: 300 })).toBeNull();
    expect(await get(`http://a.test:${port}/broken`)).toBeNull();
  });
});
