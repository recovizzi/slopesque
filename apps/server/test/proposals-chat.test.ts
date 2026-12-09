// The Propositions (openspec: add-proposals-app), against the built server (dist/): the chat line of a publication (a
// message of its author, of kind `proposal`, its mentions notifying, counted as unread; never edited nor quoted, never
// a second one), the author's edit and delete within the document's window (times moved back in the database), the
// images of the `proposal` usage kept while shown and freed after (the sweep: `purge:run`), the admin console.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mentionsMe, type MessageView, type ProposalEvent, type ProposalView } from '@slopesque/shared';
import { ask, CONSOLE_MS, dbUp, fakeIp, nextEvent, startServer, type Server } from './support/server.js';
import { sticker, upload } from './support/media.js';
import { at, doc, media, p, t } from './support/richtext-fixtures.js';
import { proposals } from './support/proposals.js';

let srv: Server;
const { room, publish, refusal, value, nextProposal, aged } = proposals(() => srv);
const sql = () => srv.db;

const isRemoved =
  (id: number) =>
  (e: ProposalEvent): e is Extract<ProposalEvent, { type: 'removed' }> =>
    e.type === 'removed' && e.id === id;
const lineEvent = (s: Parameters<typeof nextEvent>[0]) =>
  nextEvent(s, 'message-added', e => e.message.kind === 'proposal').then(e => e.message);
const unread = async (code: string, key: string, after: number) =>
  (await (
    await fetch(`${srv.URL}/api/unread`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': fakeIp() },
      body: JSON.stringify({ code, room: key, after }),
    })
  ).json()) as unknown;
const lastId = async (key: string) =>
  Number(
    (await sql()`select max(m.id) as id from messages m join rooms r on r.id = m.room_id where r.key = ${key}`)[0]!.id,
  );
const exists = async (mediaId: string) => (await sql()`select 1 from media where id = ${mediaId}`).length > 0;

describe.skipIf(!dbUp)('Propositions: the chat line, the window, the images, the console', () => {
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('a line of its author in the chat: its title, each member mentioned once, counted and notifying', async () => {
    const {
      key,
      players: [lea, max, ines, tom],
    } = await room('Léa', 'Max', 'Inès', 'Tom');
    const since = await lastId(key);
    const got = lineEvent(tom.s);
    const id = await publish(
      lea,
      doc(
        'Un jeu',
        p(at(max.id, 'Max'), t(' et '), at(ines.id, 'Inès'), t(' ? '), at(max.id, 'Max'), at(lea.id, 'Léa')),
      ),
    );
    const line: MessageView = await got;
    expect(line).toMatchObject({
      kind: 'proposal',
      from: lea.id,
      text: 'a publié une proposition : « Un jeu » dans laquelle vous êtes cité @Max @Inès',
      reply: null,
    });
    const at0 = line.text.indexOf('@Max'),
      at1 = line.text.indexOf('@Inès');
    expect(line.data).toEqual({
      proposal: { id, title: 'Un jeu' },
      mentions: [
        { id: max.id, at: at0, len: 4 },
        { id: ines.id, at: at1, len: 5 },
      ],
    });
    expect([max, ines, tom, lea].map(x => mentionsMe(line, x.id))).toEqual([true, true, false, false]);
    expect(await unread(max.code, key, since)).toEqual({
      ok: true,
      value: { count: 1, mentionCount: 1, inGame: false },
    });
    expect(await unread(tom.code, key, since)).toEqual({
      ok: true,
      value: { count: 1, mentionCount: 0, inGame: false },
    });
    // never edited, never quoted; its reactions as any message's
    expect(await refusal(lea, 'chat:edit', { id: line.id, text: 'x', mentions: [], removeMedia: false })).toBe(
      'Ce message ne peut pas être modifié.',
    );
    expect(await refusal(max, 'chat:send', { text: 'oui', replyTo: line.id, mentions: [] })).toBe(
      'Cette ligne ne peut pas être citée.',
    );
    // an edit, even with a new mention, writes no other line; the line keeps the title published
    expect(await value(lea, 'proposal:edit', { id, doc: doc('Un autre titre', p(at(tom.id, 'Tom'))) })).toBeNull();
    const lines =
      await sql()`select text, data from messages where kind = 'proposal' and data->'proposal'->>'id' = ${String(id)}`;
    expect(lines).toHaveLength(1);
    expect(lines[0]!.data.proposal.title).toBe('Un jeu');
    // without a mention: the title alone
    const plain = lineEvent(tom.s);
    await publish(lea, doc('Sans personne', p(t('x'))));
    expect((await plain).text).toBe('a publié une proposition : « Sans personne »');
    expect((await plain).data).toMatchObject({ mentions: [] });
  });

  it('its author edits it within 15 minutes, or 15 minutes after an opening; deletes it within 15 minutes', async () => {
    const {
      players: [lea, max],
    } = await room('Léa', 'Max');
    const id = await publish(lea, doc('Liste', p(t('un'))));
    expect(await refusal(max, 'proposal:start-edit', { id })).toBe('Tu ne peux modifier que tes propositions.');
    expect(await refusal(max, 'proposal:edit', { id, doc: doc('Liste', p(t('deux'))) })).toBe(
      'Tu ne peux modifier que tes propositions.',
    );
    expect(await refusal(max, 'proposal:remove', { id })).toBe('Tu ne peux supprimer que tes propositions.');
    expect(await refusal(lea, 'proposal:edit', { id, doc: doc('', p(t('deux'))) })).toBe(
      'Donne un titre à ta proposition.',
    );
    // opened at its 14th minute, saved at its 20th: accepted; opened 16 minutes ago: refused
    await aged(id, 14 * 60_000);
    expect((await value<{ until: number }>(lea, 'proposal:start-edit', { id })).until).toBeGreaterThan(Date.now());
    await aged(id, 20 * 60_000, 6 * 60_000);
    const edited = nextProposal(max.s, (e): e is Extract<ProposalEvent, { card: unknown }> => e.type === 'edited');
    expect(await value(lea, 'proposal:edit', { id, doc: doc('Liste', p(t('deux'))) })).toBeNull();
    expect((await edited).card.editedAt).not.toBeNull();
    await aged(id, 30 * 60_000, 16 * 60_000);
    const LATE = 'Cette proposition ne peut plus être modifiée.';
    expect(await refusal(lea, 'proposal:edit', { id, doc: doc('Liste', p(t('trois'))) })).toBe(LATE);
    expect(await refusal(lea, 'proposal:start-edit', { id })).toBe(LATE);
    expect(await refusal(lea, 'proposal:remove', { id })).toBe('Cette proposition ne peut plus être supprimée.');
    // within its 15 minutes: deleted with its line, for everyone
    const fresh = await publish(lea, doc('Vite', p(t('x'))));
    const [{ message_id: lineId }] = await sql()<
      [{ message_id: string }]
    >`select message_id from proposals where id = ${fresh}`;
    await value(max, 'proposal:rate', { id: fresh, value: 7 });
    await aged(fresh, 10 * 60_000);
    const removed = nextProposal(max.s, isRemoved(fresh)),
      lineGone = nextEvent(max.s, 'message-removed', e => e.id === Number(lineId));
    expect(await value(lea, 'proposal:remove', { id: fresh })).toBeNull();
    await removed;
    await lineGone;
    expect(await sql()`select 1 from messages where id = ${lineId}`).toHaveLength(0);
    expect(await sql()`select 1 from proposal_ratings where proposal_id = ${fresh}`).toHaveLength(0);
    expect(await refusal(max, 'proposal:get', { id: fresh })).toBe("Cette proposition n'est plus disponible.");
  });

  it('its images of the `proposal` usage and its stickers: kept while shown, freed at the sweep after', async () => {
    const {
      players: [lea],
    } = await room('Léa');
    const img = await upload(lea, 'proposal'),
      draft = await upload(lea, 'proposal'),
      st = await sticker(lea);
    const [{ media_id: stMedia }] = await sql()<
      [{ media_id: string }]
    >`select media_id from stickers where id = ${st.id}`;
    const id = await publish(lea, doc('Photos', p(t('x')), media('image', img.id), media('sticker', st.id)));
    // the sticker removed from the room: still shown in the proposition
    expect((await ask(lea.s, 'sticker:remove', { id: st.id })).ok).toBe(true);
    await sql()`update media set created_at = now() - interval '2 hours' where id in ${sql()([img.id, draft.id, stMedia])}`;
    await srv.admin('purge:run');
    expect([await exists(img.id), await exists(stMedia), await exists(draft.id)]).toEqual([true, true, true]);
    const full = await value<ProposalView>(lea, 'proposal:get', { id });
    expect(full.pictures[img.id]).toMatchObject({ src: `${srv.URL}/media/${img.id}` });
    expect(full.pictures[st.id]).toMatchObject({ src: `${srv.URL}/media/${stMedia}`, full: null });
    expect((await fetch(`${srv.URL}/media/${stMedia}`)).ok).toBe(true);
    // a draft's image goes after its 7 days
    await sql()`update media set expires_at = now() - interval '1 minute' where id = ${draft.id}`;
    await srv.admin('purge:run');
    expect(await exists(draft.id)).toBe(false);
    // the proposition deleted: its image and its sticker (nothing else shows them) go at the next sweep
    expect(await value(lea, 'proposal:remove', { id })).toBeNull();
    await srv.admin('purge:run');
    expect([await exists(img.id), await exists(stMedia)]).toEqual([false, false]);
  });

  it('the console lists a room’s propositions and deletes one at any time, live for the room', async () => {
    const {
      key,
      players: [lea, max],
    } = await room('Léa', 'Max');
    const id = await publish(lea, doc('Vieille idée', p(t('x'))));
    await value(max, 'proposal:rate', { id, value: 5 });
    await aged(id, 24 * 3600_000);
    const listed = await srv.admin('proposals:list', key);
    expect(listed).toContain(`${id}  « Vieille idée »  Léa`);
    expect(listed).toContain('1 avis');
    expect(await srv.admin('proposals:delete', String(id))).toContain('Annulé.'); // no terminal, no --yes
    expect(await sql()`select 1 from proposals where id = ${id}`).toHaveLength(1);
    const removed = nextProposal(max.s, isRemoved(id), CONSOLE_MS), // the events come from the console's deletion
      lineGone = nextEvent(max.s, 'message-removed', () => true, CONSOLE_MS);
    expect(await srv.admin('proposals:delete', String(id), '--yes')).toContain('Proposition supprimée');
    await removed;
    await lineGone;
    expect(await sql()`select 1 from proposals where id = ${id}`).toHaveLength(0);
    expect(
      await sql()`select 1 from admin_log where command = 'proposals:delete' and target = ${String(id)}`,
    ).toHaveLength(1);
    expect(await srv.admin('proposals:delete', String(id), '--yes')).toContain(
      'Aucune proposition avec cet identifiant.',
    );
  });
});
