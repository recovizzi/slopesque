// The Texte riche documents (openspec: add-richtext-app), against the built server (dist/): sent into the chat as a
// message of kind `doc` (its shown title as its text, its pictures resolved, its mentions relabelled and kept), refused
// when the server says so (links, limits, pictures, strangers), edited 15 minutes after sending or 15 minutes after its
// opening (the message's times moved back in the database), never by `chat:edit`; quoted by its title; followed by an
// emoji's rename and a sticker's deletion; counted in the unread badge with its mention.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { DOC_EDIT_WINDOW, mentionsOf, type RoomState } from '@slopesque/shared';
import { loadEnv } from '../src/config/env.js';
import { nextEvent } from './helpers.js';
import { dbUp, harness, type Player } from './richtext-harness.js';
import { at, bold, dataOf, doc, media, net10, p, t } from './richtext-fixtures.js';

const { URL, ask, newRoom, player, upload, sticker, post, refused, start, stop } = harness(23202);

describe.skipIf(!dbUp)('Texte riche documents', () => {
  let db: postgres.Sql;
  const players: Player[] = [];
  const pair = async () => {
    const key = newRoom();
    const a = await player('Léa', key),
      b = await player('Hugo', key);
    players.push(a, b);
    return { key, a, b };
  };
  /** The message's times moved back: sent `ms` ago, its edit opened `opened` ms ago (null: never). */
  const aged = (id: number, ms: number, opened: number | null = null) =>
    db`update messages set created_at = now() - make_interval(secs => ${ms / 1000}),
      edit_opened_at = ${opened === null ? null : db`now() - make_interval(secs => ${opened / 1000})`} where id = ${id}`;
  beforeAll(async () => {
    await start();
    db = postgres(loadEnv().DATABASE_URL, { max: 1, onnotice: () => {} });
  }, 20_000);
  afterAll(async () => {
    for (const x of players) x.s.close();
    await db?.end();
    stop();
  });

  it('a document arrives as a message: its title, its pictures, its mentions relabelled', async () => {
    const { key, a, b } = await pair();
    const img = await upload(a, 'chat'),
      st = await sticker(a);
    const m = await post(
      a,
      b,
      doc(
        'Règles maison',
        p(t('Salut '), bold('tout le monde'), t(' '), at(b.id, 'Hug')),
        media('image', img.id),
        media('sticker', st.id),
        media('gif', null),
      ),
    );
    expect(m).toMatchObject({ kind: 'doc', from: a.id, text: 'Règles maison', editedAt: null, media: null });
    const data = dataOf(m);
    expect(data.doc.content[0]).toEqual(p(t('Salut '), bold('tout le monde'), t(' '), at(b.id, 'Hugo')));
    expect(data.pictures[img.id]).toMatchObject({ src: `${URL}/media/${img.id}`, w: 64, h: 48, animated: false });
    expect(data.pictures[st.id]).toMatchObject({ src: st.src, full: null });
    expect(mentionsOf(m.data)).toEqual([{ id: b.id, at: expect.any(Number), len: 5 }]);
    const [row] = await db`select text, data from messages where id = ${m.id}`;
    const { at: where } = mentionsOf(row!.data)[0]!;
    expect((row!.text as string).slice(where, where + 5)).toBe('@Hugo');
    expect(row!.text).toBe('Règles maison\nSalut tout le monde @Hugo');
    expect(row!.data.pictures).toBeUndefined(); // resolved when viewed, never kept
    // the history holds it the same
    const again = (await ask<RoomState>(b.s, 'room:join', { key, after: null })) as { value: RoomState };
    expect(dataOf(again.value.chat.messages.find(x => x.id === m.id)!).pictures[img.id]).not.toBeNull();
  });

  it('without a title, its first line; a reply quotes it, without its mentions', async () => {
    const { a, b } = await pair();
    const m = await post(a, b, doc('', p(t('Pour qu’on arrête '), at(b.id, 'Hugo')), p(t('la suite'))));
    expect(m.text).toBe('Pour qu’on arrête @Hugo');
    const got = nextEvent(a.s, 'message', e => e.message.text === 'ok !');
    expect((await ask(b.s, 'chat:send', { text: 'ok !', replyTo: m.id, mentions: [] })).ok).toBe(true);
    expect((await got).message.reply).toMatchObject({
      id: m.id,
      text: 'Pour qu’on arrête @Hugo',
      kind: 'doc',
      mentions: [],
    });
  });

  it('refuses what the server refuses', async () => {
    const { a } = await pair();
    const link = p({ type: 'text', text: 'ici', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] });
    expect(await refused(a, doc('x', link))).toBe('Lien refusé : seules les adresses http et https sont permises.');
    expect(await refused(a, doc('x', ...Array.from({ length: 21 }, () => media('gif', null))))).toBe(
      '20 images au plus dans un document.',
    );
    expect(await refused(a, doc('Titre seul', p()))).toBe('Le document est vide.');
    expect(await refused(a, doc('x', { type: 'table', content: [] } as never))).toBeTruthy();
    expect(await refused(a, doc('x', p(t('a')), media('sticker', crypto.randomUUID())))).toBe(
      "Ce sticker n'existe plus.",
    );
    const other = await player('Tom', newRoom());
    players.push(other);
    const theirs = await sticker(other);
    expect(await refused(a, doc('x', media('sticker', theirs.id)))).toBe("Ce sticker n'existe plus.");
    expect(await refused(a, doc('x', p(at(crypto.randomUUID(), 'Zoé'))))).toBe("Ce joueur n'est pas dans le salon.");
    expect(await refused(a, doc('x', p(at(other.id, 'Tom'))))).toBe("Ce joueur n'est pas dans le salon.");
    expect(await refused(a, doc('x', media('image', crypto.randomUUID())))).toBe(
      "Une image du document n'est plus disponible : remplace-la.",
    );
    const st = await upload(a, 'sticker'); // a picture of another usage is no image of the chat
    expect(await refused(a, doc('x', media('image', st.id)))).toBe(
      "Une image du document n'est plus disponible : remplace-la.",
    );
  });

  it('its author edits it within 15 minutes: everyone gets it, a new mention kept', async () => {
    const { a, b } = await pair();
    const m = await post(a, b, doc('Liste', p(t('un'))));
    const open = await ask<{ until: number }>(a.s, 'doc:edit-open', { id: m.id });
    expect(open.ok).toBe(true);
    const until = (open as { value: { until: number } }).value.until;
    expect(until).toBeGreaterThan(Date.now() + DOC_EDIT_WINDOW - 5000);
    expect(await ask(b.s, 'doc:edit-open', { id: m.id })).toEqual({
      ok: false,
      error: 'Tu ne peux modifier que tes documents.',
    });
    const got = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    const r = await ask(a.s, 'doc:edit', { id: m.id, doc: doc('Liste', p(t('un, deux '), at(b.id, 'Hugo'))) });
    expect(r).toEqual({ ok: true, value: null });
    const e = await got;
    expect(e.message.editedAt).toBeGreaterThanOrEqual(m.at);
    expect(dataOf(e.message).doc.content[0]).toEqual(p(t('un, deux '), at(b.id, 'Hugo')));
    expect(mentionsOf(e.message.data).map(x => 'id' in x && x.id)).toEqual([b.id]);
    expect(e.quote).toMatchObject({ id: m.id, text: 'Liste', kind: 'doc' });
    // `chat:edit` never edits a document
    expect(await ask(a.s, 'chat:edit', { id: m.id, text: 'x', mentions: [], removeMedia: false })).toEqual({
      ok: false,
      error: "Un document se modifie dans l'application Texte riche.",
    });
  });

  it('too late when never opened; still saved 15 minutes after an opening at its 14th minute', async () => {
    const { a, b } = await pair();
    const late = await post(a, b, doc('Vieux', p(t('a'))));
    await aged(late.id, 16 * 60_000);
    const LATE = { ok: false, error: 'Ce document ne peut plus être modifié.' };
    expect(await ask(a.s, 'doc:edit-open', { id: late.id })).toEqual(LATE);
    expect(await ask(a.s, 'doc:edit', { id: late.id, doc: doc('Vieux', p(t('b'))) })).toEqual(LATE);

    const m = await post(a, b, doc('Récent', p(t('a'))));
    await aged(m.id, 14 * 60_000);
    const open = (await ask<{ until: number }>(a.s, 'doc:edit-open', { id: m.id })) as {
      ok: true;
      value: { until: number };
    };
    expect(open.ok).toBe(true);
    // 20 minutes after sending, opened 6 minutes ago: saved
    await aged(m.id, 20 * 60_000, 6 * 60_000);
    const again = (await ask<{ until: number }>(a.s, 'doc:edit-open', { id: m.id })) as { value: { until: number } };
    expect(Math.abs(again.value.until - (Date.now() + 9 * 60_000))).toBeLessThan(5000); // the same opening, unchanged
    expect(await ask(a.s, 'doc:edit', { id: m.id, doc: doc('Récent', p(t('b'))) })).toEqual({ ok: true, value: null });
    // opened 16 minutes ago: no more
    await aged(m.id, 30 * 60_000, 16 * 60_000);
    expect(await ask(a.s, 'doc:edit', { id: m.id, doc: doc('Récent', p(t('c'))) })).toEqual(LATE);
  });

  it('an emoji renamed is rewritten in a document, its mentions moved; a sticker deleted shows gone', async () => {
    const { a, b } = await pair();
    const list = nextEvent(a.s, 'emoji', e => e.emoji.some(x => x.name === 'ouf'));
    expect((await ask(a.s, 'emoji:add', { name: 'ouf', mediaId: (await upload(a, 'emoji')).id })).ok).toBe(true);
    const ouf = (await list).emoji.find(x => x.name === 'ouf')!;
    const st = await sticker(a);
    const m = await post(a, b, doc('Ouf :ouf:', p(t(':ouf: enfin '), at(b.id, 'Hugo')), media('sticker', st.id)));
    const edited = nextEvent(b.s, 'message-edited', e => e.message.id === m.id);
    expect((await ask(b.s, 'emoji:rename', { id: ouf.id, name: 'pfiou' })).ok).toBe(true);
    const after = (await edited).message;
    expect(after.text).toBe('Ouf :pfiou:');
    expect(after.editedAt).toBeNull();
    expect(dataOf(after).doc.content[0]).toEqual(p(t(':pfiou: enfin '), at(b.id, 'Hugo')));
    const [row] = await db`select text, data from messages where id = ${m.id}`;
    const where = mentionsOf(row!.data)[0]!.at;
    expect((row!.text as string).slice(where, where + 5)).toBe('@Hugo');

    const updated = nextEvent(b.s, 'message-updated', e => e.message.id === m.id);
    expect((await ask(a.s, 'sticker:remove', { id: st.id })).ok).toBe(true);
    expect(dataOf((await updated).message).pictures[st.id]).toBeNull();
  });

  it('counts in the unread badge, as a mention of who it mentions', async () => {
    const { key, a, b } = await pair();
    const since = (
      await db`select max(m.id) as id from messages m join rooms r on r.id = m.room_id where r.key = ${key}`
    )[0]!.id as number;
    await post(a, b, doc('Pour Hugo', p(at(b.id, 'Hugo'))));
    const res = await fetch(`${URL}/api/unread`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': net10() },
      body: JSON.stringify({ code: b.code, room: key, since: Number(since) }),
    });
    expect(await res.json()).toEqual({ ok: true, value: { count: 1, mentions: 1, inGame: false } });
  });
});
