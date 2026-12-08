// « @everyone » and « @activity » (openspec: add-mentions, decision 7), against the built server (dist/): the server
// checks their place, keeps « @everyone » with no list, and freezes the participants of an « @activity » when it is
// sent — the players seated at a card table (no robot, no spectator), the members present in any other activity —,
// the author left out; an « @activity » with no participant is dropped; an edit keeps the participants frozen when sent.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mentionsMe, mentionsOf, participantsOf, type MessageView, type RoomState } from '@slopesque/shared';
import { post } from './support/richtext.js';
import { at, doc, p, t } from './support/richtext-fixtures.js';
import { ask, dbUp, nextEvent, startServer, waitFor, type Player, type Server } from './support/server.js';

let srv: Server;
const player = (name: string, key: string, code?: string) => srv.player({ name, join: key, code });

/** `from` sends `text` claiming `mentions`: the server's answer, and the message `to` received (when sent). */
async function send(from: Player, to: Player, text: string, mentions: unknown) {
  const got = nextEvent(to.s, 'message-added', e => e.message.text === text);
  const r = await ask(from.s, 'chat:send', { replyTo: null, text, mentions });
  return { r, message: r.ok ? (await got).message : null };
}
const EVERYONE = [{ special: 'everyone', at: 0 }],
  ACTIVITY = [{ special: 'activity', at: 0 }];

/** The presence's grace of this file's server (PRESENCE_GRACE_MS): the product's 15 s lowered. */
const GRACE_MS = 1_500;

describe.skipIf(!dbUp)('special mentions', () => {
  beforeAll(async () => {
    srv = await startServer({ env: { ROBOT_DELAY_MS: '5', PRESENCE_GRACE_MS: String(GRACE_MS) } });
  });
  afterAll(() => srv?.stop());

  describe('« @everyone », and « @activity » at a card table', () => {
    let key: string, a: Player, b: Player, d: Player;
    beforeAll(async () => {
      key = await srv.room();
      a = await player('Léa', key); // the host: the room's first player
      b = await player('Hugo', key);
      d = await player('Zoé', key);
      d.s.close(); // Zoé closes her panel
    });

    it('keeps « @everyone » at its place with no list: every member but the author is mentioned', async () => {
      const { r, message } = await send(a, b, '@everyone on joue ?', EVERYONE);
      expect(r.ok).toBe(true);
      expect(message!.data).toEqual({ mentions: [{ special: 'everyone', at: 0, len: 9 }] });
      for (const who of [b.id, d.id]) expect(mentionsMe(message!, who)).toBe(true);
      expect(mentionsMe(message!, a.id)).toBe(false);
    });

    it('drops a special word not at its place, refuses an unknown one, counts them in the 10', async () => {
      const { message } = await send(a, b, 'salut @everyone', EVERYONE);
      expect(mentionsOf(message!.data)).toEqual([]);
      expect(
        (await ask(a.s, 'chat:send', { replyTo: null, text: '@here', mentions: [{ special: 'here', at: 0 }] })).ok,
      ).toBe(false);
      const many = Array.from({ length: 11 }, () => EVERYONE[0]);
      expect((await ask(a.s, 'chat:send', { replyTo: null, text: '@everyone', mentions: many })).ok).toBe(false);
    });

    it('a card table: the seated players only, the author left out, frozen when sent', async () => {
      expect(
        (await ask(a.s, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tdc', playerCount: null } })).ok,
      ).toBe(true);
      expect((await ask(a.s, 'cards:set-player-count', { game: 'tdc', playerCount: 3 })).ok).toBe(true);
      const seated = waitFor(
        a.s,
        e => (e.type === 'cards' && e.cards.seats.some(s => s.player === b.id)) || undefined,
        'b seated',
      );
      expect(await ask(b.s, 'table:join')).toMatchObject({ ok: true, value: 'ok' });
      await seated;
      // Léa watches (not seated): her « @activity » mentions Hugo, seated, not the robots nor herself
      const sent = await send(a, b, '@activity à vous', ACTIVITY);
      expect(sent.message!.data).toEqual({
        mentions: [{ special: 'activity', at: 0, len: 9 }],
        participants: [b.id],
      });
      expect(mentionsMe(sent.message!, b.id)).toBe(true);
      expect(mentionsMe(sent.message!, d.id)).toBe(false);
      // Hugo is the only one seated: his own « @activity » has no participant, dropped (the text stays)
      const alone = await send(b, a, '@activity seul', ACTIVITY);
      expect(alone.r.ok).toBe(true);
      expect(alone.message!.data ?? null).toBeNull();
      // Hugo leaves the table, Léa sits: the message sent before still mentions Hugo only
      expect((await ask(b.s, 'table:leave')).ok).toBe(true);
      expect(await ask(a.s, 'table:join')).toMatchObject({ ok: true, value: 'ok' });
      const page = (await ask<RoomState>(b.s, 'room:join', { key, after: null })) as { value: RoomState };
      const kept = page.value.chat.messages.find((m: MessageView) => m.id === sent.message!.id)!;
      expect(participantsOf(kept.data)).toEqual([b.id]);
      expect((await ask(a.s, 'table:leave')).ok).toBe(true);
    });
  });

  // Zoé closes her panel: away once her grace is over (GRACE_MS). Each test has a room of its own where she
  // is: the rooms are made together, so that the grace is waited once.
  describe('« @activity » in a community activity', () => {
    const SETUP_MS = GRACE_MS + 15_000;
    /** Léa (the host), Hugo, and Zoé away, in a room where the Demi-disque is played. */
    const awayRoom = async () => {
      const key = await srv.room();
      const a = await player('Léa', key);
      const b = await player('Hugo', key);
      let d = await player('Zoé', key);
      expect((await ask(a.s, 'activity:choose', { choice: { activity: 'disk', mode: 'amphi' } })).ok).toBe(true);
      const away = waitFor(
        a.s,
        e => (e.type === 'member' && e.member.id === d.id && e.member.presence !== 'here') || undefined,
        'Zoé away',
        SETUP_MS,
      );
      d.s.close();
      await away;
      return { key, a, b, d: () => d, back: async () => (d = await player('Zoé', key, d.code)) };
    };
    type AwayRoom = Awaited<ReturnType<typeof awayRoom>>;
    let frozen: AwayRoom, edited: AwayRoom;
    beforeAll(async () => {
      [frozen, edited] = await Promise.all([awayRoom(), awayRoom()]);
    }, SETUP_MS + 15_000);

    it('the members present when sent, frozen across comings and goings', async () => {
      const { key, a, b } = frozen;
      const sent = await send(a, b, '@activity votez', ACTIVITY);
      expect(participantsOf(sent.message!.data)).toEqual([b.id]);
      // Zoé opens her panel again: the message still doesn't mention her, and still mentions Hugo
      const d = await frozen.back();
      const page = (await ask<RoomState>(d.s, 'room:join', { key, after: null })) as { value: RoomState };
      const kept = page.value.chat.messages.find((m: MessageView) => m.id === sent.message!.id)!;
      expect(mentionsMe(kept, d.id)).toBe(false);
      expect(mentionsMe(kept, b.id)).toBe(true);
    });

    it('an edit keeps the participants frozen when sent (openspec: add-message-edit), Zoé still out', async () => {
      const { a, b } = edited;
      const sent = await send(a, b, '@activity votez', ACTIVITY);
      // a document: its author first, then the participants frozen (update-wire-names, decision 4)
      const posted = await post(a, b, doc('Vote', p(at('activity', 'activity'), t(' votez'))));
      expect(posted.data).toMatchObject({ participants: [a.id, b.id] });
      await edited.back(); // Zoé is here when it is edited
      const docDone = nextEvent(b.s, 'message-edited', e => e.message.id === posted.id);
      const again = doc('Vote', p(at('activity', 'activity'), t(' votez vite')));
      expect((await ask(a.s, 'doc:edit', { id: posted.id, doc: again })).ok).toBe(true);
      expect((await docDone).message.data).toMatchObject({ participants: [a.id, b.id] });
      const done = nextEvent(b.s, 'message-edited', e => e.message.id === sent.message!.id);
      expect(
        (
          await ask(a.s, 'chat:edit', {
            removeMedia: false,
            id: sent.message!.id,
            text: '@activity votez vite',
            mentions: ACTIVITY,
          })
        ).ok,
      ).toBe(true);
      expect(participantsOf((await done).message.data)).toEqual([b.id]);
    });

    it('a message edited to add its first « @activity »: those present now', async () => {
      const key = await srv.room();
      const a = await player('Léa', key);
      const b = await player('Hugo', key);
      const d = await player('Zoé', key);
      expect((await ask(a.s, 'activity:choose', { choice: { activity: 'disk', mode: 'amphi' } })).ok).toBe(true);
      const plain = await send(a, b, 'votez', []);
      const added = nextEvent(b.s, 'message-edited', e => e.message.id === plain.message!.id);
      expect(
        (
          await ask(a.s, 'chat:edit', {
            removeMedia: false,
            id: plain.message!.id,
            text: '@activity votez',
            mentions: ACTIVITY,
          })
        ).ok,
      ).toBe(true);
      expect(participantsOf((await added).message.data).sort()).toEqual([b.id, d.id].sort());
    });
  });
});
