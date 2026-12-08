// The Paquets de cartes over the real server (openspec: add-decks-app): my creations (ten at most, a trump set's cards,
// a copy, a deletion, a set of robots' names and its rule), a card's picture at the card's shape (an animation cut and kept animated, its first picture
// still), what a room may show (its current members' creations), the host's choice shown from the next deal, a
// creator who leaves or a creation deleted: back to Classique.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Socket } from 'socket.io-client';
import sharp from 'sharp';
import { BotNames } from '@slopesque/engines';
import type { CardCrop, CardsView, CardShape, DeckView, RoomDeckView, UploadResult } from '@slopesque/shared';
import { ask, dbUp, startServer, waitFor, type Player, type Server } from './support/server.js';
const blink = readFileSync(new URL('./fixtures/blink.gif', import.meta.url)); // 64 × 192, 4 pictures

const cards = (s: Socket, f: (c: CardsView) => boolean) =>
  waitFor(s, e => (e.type === 'cards' && f(e.cards) ? e.cards : undefined), 'cards update');
async function ok<T>(p: Player, ev: string, body: unknown = {}) {
  const r = await ask<T>(p.s, ev, body);
  if (!r.ok) throw new Error(`${ev}: ${r.error}`);
  return r.value;
}
/** A card's picture uploaded: a new still picture each time (or the body given), its upload's answer. */
async function picture(p: Player, shape: CardShape, body?: Buffer, crop: CardCrop | null = null) {
  const [r, g, b] = [0, 0, 0].map(() => Math.floor(Math.random() * 256)) as [number, number, number];
  body ??= await sharp({ create: { width: 106, height: 154, channels: 3, background: { r, g, b } } })
    .png()
    .toBuffer();
  const t = await ok<{ ticket: string; url: string }>(p, 'deck:get-ticket', { shape, crop });
  const res = (await (
    await fetch(t.url, { method: 'POST', headers: { 'x-ticket': t.ticket }, body })
  ).json()) as UploadResult;
  if (!res.ok) throw new Error(res.error);
  return res.value;
}
const save = (p: Player, keys: string[]) =>
  ok(p, 'account:set-rooms', { rooms: keys.map(key => ({ key, name: key, pending: false })) });

describe.skipIf(!dbUp)('Paquets de cartes', () => {
  let srv: Server, key: string, host: Player, a: Player, b: Player;
  beforeAll(async () => {
    srv = await startServer({ env: { ROBOT_DELAY_MS: '5' } }); // the robots play a deal at once
    key = await srv.room();
    host = await srv.player({ name: 'Hôte', join: key });
    a = await srv.player({ name: 'Hugo', join: key });
    b = await srv.player({ name: 'Bea', join: key }); // in the room, but not in her list: not a member whose creations it shows
    await save(host, [key]);
    await save(a, [key]);
  });
  afterAll(() => srv?.stop());

  it('my creations: a trump set and its cards, a copy, ten at most, a deletion', async () => {
    const set = await ok<DeckView>(b, 'deck:create', {
      kind: 'trumps',
      name: 'Atouts de Bea',
      back: null,
      names: null,
    });
    expect(set).toMatchObject({ kind: 'trumps', name: 'Atouts de Bea', cards: {} });
    const p1 = await picture(b, 'trump');
    expect([p1.w, p1.h]).toEqual([160, 232]); // the inside of a trump (53 × 77) at the table's width
    const p2 = await picture(b, 'trump');
    await ok(b, 'deck:set-card', { id: set.id, card: 7, mediaId: p1.id });
    await ok(b, 'deck:set-card', { id: set.id, card: 21, mediaId: p2.id });
    const swapped = await ok<DeckView>(b, 'deck:swap', { id: set.id, first: 7, second: 3 });
    expect(Object.keys(swapped.cards).sort()).toEqual(['21', '3']);
    expect(swapped.cards['3']).toMatchObject({ mediaId: p1.id, animated: false, still: null });
    expect(
      await (await fetch(swapped.cards['3']!.large)).arrayBuffer().then(x => sharp(Buffer.from(x)).metadata()),
    ).toMatchObject({ width: 400, height: 581 });
    // a creation of someone else's: never mine to change
    expect((await ask(a.s, 'deck:rename', { id: set.id, name: 'À moi' })).ok).toBe(false);
    const copy = await ok<DeckView>(b, 'deck:duplicate', { id: set.id });
    expect(copy.name).toBe('Atouts de Bea (copie)');
    expect(copy.cards['3']!.mediaId).toBe(p1.id); // the same pictures
    expect((await ask(b.s, 'deck:create', { kind: 'back', name: 'Dos', back: null })).ok).toBe(false); // needs a picture
    const back = await picture(b, 'back');
    expect([back.w, back.h]).toEqual([160, 224]);
    for (let i = 0; i < 8; i++)
      await ok(b, 'deck:create', {
        kind: 'back',
        name: `Dos ${i}`,
        back: { mediaId: back.id, bordered: true, mirrored: i % 2 === 1 },
        names: null,
      });
    const full = await ask(b.s, 'deck:create', { kind: 'trumps', name: 'Une de trop', back: null, names: null });
    expect(full.ok).toBe(false);
    expect((full as { error: string }).error).toMatch(/^Dix créations au plus/);
    expect(await ok<DeckView[]>(b, 'deck:list')).toHaveLength(10);
    expect((await ask(b.s, 'deck:duplicate', { id: set.id })).ok).toBe(false);
    await ok(b, 'deck:remove', { id: copy.id });
    const left = await ok<DeckView[]>(b, 'deck:list');
    expect(left).toHaveLength(9);
    expect(left[0]!.cards['3']!.mediaId).toBe(p1.id); // the copy gone, the pictures kept by the first
  });

  it('an animation: cut to its frame, kept animated at the card’s shape, its first picture still', async () => {
    const crop = { x: 0, y: 0.25, w: 1, h: 0.5 }; // 64 × 96 of 64 × 192
    const up = await picture(a, 'back', blink, crop);
    const meta = await sharp(Buffer.from(await (await fetch(up.url)).arrayBuffer()), { animated: true }).metadata();
    expect([meta.width, meta.pageHeight, meta.pages]).toEqual([160, 224, 4]);
    const still = await fetch(`${up.url.replace(/\.webp$/, '')}/still`);
    expect(still.ok).toBe(true);
    expect((await sharp(Buffer.from(await still.arrayBuffer())).metadata()).pages ?? 1).toBe(1);
    const d = await ok<DeckView>(a, 'deck:create', {
      kind: 'back',
      name: 'Dos de Hugo',
      back: { mediaId: up.id, bordered: false, mirrored: true },
      names: null,
    });
    expect(d.cards['0']).toMatchObject({ animated: true, mediaId: up.id });
    expect(d.cards['0']!.still).toMatch(/\/still$/);
  });

  it('the host chooses among the members’ creations; the table shows it at once before the deal, then from the next', async () => {
    const trumps = await ok<DeckView>(a, 'deck:create', {
      kind: 'trumps',
      name: 'Atouts de Hugo',
      back: null,
      names: null,
    });
    const room0 = await ok<RoomDeckView[]>(host, 'deck:list-room');
    expect(room0.map(d => d.name)).toEqual(['Dos de Hugo']); // a trump set without a picture: not yet; Bea's: no
    await ok(a, 'deck:set-card', { id: trumps.id, card: 1, mediaId: (await picture(a, 'trump')).id });
    const room = await ok<RoomDeckView[]>(host, 'deck:list-room');
    expect(room.map(d => d.name)).toEqual(['Atouts de Hugo', 'Dos de Hugo']);
    expect(room.every(d => d.owner === a.id)).toBe(true);
    const back = room[1]!;
    expect(back).toMatchObject({ bordered: false, mirrored: true });
    expect(back.cards['0']!.still).toMatch(/\/still$/);
    const bea = (await ok<DeckView[]>(b, 'deck:list'))[1]!;
    expect((await ask(host.s, 'cards:set-look', { kind: 'back', deck: bea.id })).ok).toBe(false); // not a member's

    expect(
      (await ask(host.s, 'activity:choose', { choice: { activity: 'cards', cardGame: 'tarot', playerCount: 5 } })).ok,
    ).toBe(true);
    await ok(a, 'table:join');
    expect((await ask(a.s, 'cards:set-look', { kind: 'trumps', deck: trumps.id })).ok).toBe(false); // the host only
    const chosen = cards(a.s, v => v.settings.look.trumps === trumps.id && v.settings.look.back === back.id);
    await ok(host, 'cards:set-look', { kind: 'trumps', deck: trumps.id });
    await ok(host, 'cards:set-look', { kind: 'back', deck: back.id });
    // before the deal: shown at once (add-decks-app, « Apparence des cartes à la table »)
    expect((await chosen).look).toMatchObject({ trumps: { id: trumps.id }, back: { id: back.id }, bots: null });
    const dealt = cards(a.s, v => !!v.tarot && !!v.look.trumps);
    await ok(host, 'cards:deal');
    const c = await dealt;
    expect(c.look.trumps).toMatchObject({ id: trumps.id, owner: a.id, name: 'Atouts de Hugo' });
    expect(Object.keys(c.look.trumps!.cards)).toEqual(['1']);
    expect(c.look.back).toMatchObject({ id: back.id, mirrored: true });

    // the creator changes his set mid-deal: this deal keeps its cards
    await ok(a, 'deck:set-card', { id: trumps.id, card: 2, mediaId: (await picture(a, 'trump')).id });
    const set = cards(a.s, v => v.settings.bots === 'facile');
    await ok(host, 'cards:set-bots', { level: 'facile' });
    expect(Object.keys((await set).look.trumps!.cards)).toEqual(['1']);

    // he leaves the room (off his list): the host's choice back to Classique, this deal untouched
    const gone = cards(host.s, v => v.settings.look.trumps === null && v.settings.look.back === null);
    await save(a, []);
    const after = await gone;
    expect(after.look.trumps?.id).toBe(trumps.id);
    expect(await ok<RoomDeckView[]>(host, 'deck:list-room')).toEqual([]);
    // the robots play on (all passing: a new deal at once); the next deal in Classique
    const ended = cards(host.s, v => v.tarot?.deal !== c.tarot!.deal || v.tarot?.phase === 'done');
    await ok(a, 'table:leave');
    let next = await ended;
    if (next.tarot?.deal === c.tarot!.deal) {
      const dealt2 = cards(host.s, v => v.tarot?.deal !== c.tarot!.deal);
      await ok(host, 'cards:deal');
      next = await dealt2;
    }
    expect(next.look).toEqual({ trumps: null, back: null, bots: null });
  }, 60_000); // many intents and picture uploads

  it('a creation deleted: the host’s choice back to Classique', async () => {
    await save(a, [key]);
    const mine = await ok<DeckView[]>(a, 'deck:list');
    const back = mine.find(d => d.kind === 'back')!;
    const chosen = cards(host.s, v => v.settings.look.back === back.id);
    await ok(host, 'cards:set-look', { kind: 'back', deck: back.id });
    await chosen;
    const gone = cards(host.s, v => v.settings.look.back === null);
    await ok(a, 'deck:remove', { id: back.id });
    await gone;
    expect((await ask(a.s, 'deck:remove', { id: back.id })).ok).toBe(false);
  });

  it('a set of robots’ names: its rule, a change, a copy; the host’s choice names the robots, its creator gone → Slopesque’s', async () => {
    const PIRATES = ['Barbe-Noire', 'Jack', 'Morgan', 'Anne', 'Kidd', 'Drake', 'Flint', 'Silver', 'Read', 'Teach'];
    const create = (names: unknown) => ask(a.s, 'deck:create', { kind: 'bots', name: 'Pirates', back: null, names });
    const twins = await create(PIRATES.map((n, i) => (i === 9 ? '  barbe-noire ' : n)));
    expect(twins.ok).toBe(false);
    expect((twins as { error: string }).error).toBe('Dix noms remplis et tous différents (12 caractères au plus).');
    expect((await create(PIRATES.map((n, i) => (i === 2 ? '   ' : n)))).ok).toBe(false); // empty
    expect((await create(PIRATES.map((n, i) => (i === 2 ? 'Capitaine Nemo' : n)))).ok).toBe(false); // 14
    expect((await create(PIRATES.slice(0, 9))).ok).toBe(false); // 9 names
    expect((await ask(a.s, 'deck:create', { kind: 'bots', name: 'X', back: null, names: null })).ok).toBe(false);
    const r = await create(PIRATES.map(n => (n === 'Jack' ? '  Jack   Sparrow ' : n)));
    if (!r.ok) throw new Error(r.error);
    const d = r.value as DeckView;
    expect(d).toMatchObject({ kind: 'bots', name: 'Pirates', cards: {} });
    expect(d.names![1]).toBe('Jack Sparrow'); // cleaned
    const moved = await ok<DeckView>(a, 'deck:set-names', { id: d.id, names: [...PIRATES.slice(1), PIRATES[0]] });
    expect(moved.names).toEqual([...PIRATES.slice(1), PIRATES[0]]);
    expect((await ask(a.s, 'deck:set-names', { id: d.id, names: [...PIRATES.slice(1), 'jack'] })).ok).toBe(false);
    expect((await ask(a.s, 'deck:set-card', { id: d.id, card: 0, mediaId: null })).ok).toBe(false); // no picture
    const copy = await ok<DeckView>(a, 'deck:duplicate', { id: d.id });
    expect(copy.names).toEqual(moved.names);
    await ok(a, 'deck:remove', { id: copy.id });
    const room = await ok<RoomDeckView[]>(host, 'deck:list-room');
    expect(room.find(x => x.id === d.id)).toMatchObject({ kind: 'bots', names: moved.names, owner: a.id });

    /** A new deal (the robots may still be ending theirs), its view once `f` holds. */
    const deal = async (f: (c: CardsView) => boolean) => {
      const seen = cards(host.s, f);
      for (let i = 0; i < 100 && !(await ask(host.s, 'cards:deal')).ok; i++)
        await new Promise(res => setTimeout(res, 100));
      return seen;
    };
    const robots = (c: CardsView) => c.seats.filter(x => !x.player).map(x => x.bot);
    await ok(host, 'cards:set-look', { kind: 'bots', deck: d.id });
    const named = await deal(c => c.look.bots?.id === d.id);
    expect(robots(named).length).toBeGreaterThan(0);
    expect(robots(named).every(n => PIRATES.includes(n))).toBe(true);
    expect(new Set(robots(named)).size).toBe(robots(named).length);

    // its creator leaves the room: the host's choice back to Classique, Slopesque's names at the next deal
    const gone = cards(host.s, v => v.settings.look.bots === null);
    await save(a, []);
    await gone;
    const classic = await deal(c => c.look.bots === null);
    expect(robots(classic).every(n => (BotNames.DEFAULTS as readonly string[]).includes(n))).toBe(true);
  }, 60_000); // many intents and robots’ deals
});
