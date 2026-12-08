// The holes closed by the security review of 2026-11-20 (SECURITE.md), so they stay closed.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import type { RoomState } from '@slopesque/shared';
import { privateIp } from '../src/external/private-ip.js';
import { ask, dbUp, dial, refusal, startServer, type Server } from './support/server.js';

let srv: Server;
const connect = async () => (await srv.player()).s;

describe('the SSRF filter', () => {
  it('refuses the internal addresses, IPv4 written inside IPv6 too', () => {
    for (const ip of [
      '127.0.0.1',
      '10.1.2.3',
      '172.18.0.2',
      '::1',
      '::ffff:7f00:1',
      '::ffff:127.0.0.1',
      '::ffff:ac12:2',
      '64:ff9b::7f00:1',
      '198.18.0.5',
      'fd00::1',
    ])
      expect(privateIp(ip), ip).toBe(true);
    for (const ip of ['8.8.8.8', '2606:4700::1111', '::ffff:808:808']) expect(privateIp(ip), ip).toBe(false);
  });
});

describe.skipIf(!dbUp)('closed holes', () => {
  let a: Socket,
    b: Socket,
    keyA = '',
    keyB = '';
  beforeAll(async () => {
    srv = await startServer();
    keyA = await srv.room();
    keyB = await srv.room();
    a = await connect();
    b = await connect();
    await ask(a, 'room:join', { key: keyA, after: null });
    await ask(b, 'room:join', { key: keyB, after: null });
  });
  afterAll(() => srv?.stop());

  it('a reply never shows a message of another room', async () => {
    await ask(a, 'chat:send', { replyTo: null, text: 'secret de la salle A', mentions: [] });
    const idA = (
      (await ask<RoomState>(a, 'room:join', { key: keyA, after: null })) as { value: RoomState }
    ).value.chat.messages.find(m => m.text === 'secret de la salle A')!.id;
    expect((await ask(b, 'chat:send', { text: 'curieux', replyTo: idA, mentions: [] })).ok).toBe(true);
    const seen = (
      (await ask<RoomState>(b, 'room:join', { key: keyB, after: null })) as { value: RoomState }
    ).value.chat.messages.find(m => m.text === 'curieux')!;
    expect(seen.reply?.text ?? '').not.toContain('secret');
  });

  it('an upload without a ticket is refused before its body is read', async () => {
    const r = await fetch(`${srv.URL}/api/media`, {
      method: 'POST',
      headers: { 'x-ticket': 'nope' },
      body: new Uint8Array(5 * 1024 * 1024),
    });
    expect(r.status).toBe(403);
  });

  it('a GIF is a https link to KLIPY or GIPHY only', async () => {
    for (const url of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', 'https://tracker.example/x.gif'])
      expect(
        (
          await ask(b, 'chat:send-gif', {
            text: '',
            replyTo: null,
            gif: { id: '1', provider: 'X', url, w: 1, h: 1, title: 'x' },
            mentions: [],
          })
        ).ok,
        url,
      ).toBe(false);
  });

  it('a new account is never made under a weak code', async () => {
    const s = dial(srv.URL, { code: 'AAAA-AAAA-AAAA-AAAA' });
    expect((await refusal(s)).data.reason).toBe('code');
    s.close();
  });
});
