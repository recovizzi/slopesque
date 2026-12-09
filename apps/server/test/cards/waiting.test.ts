// A table full of players (openspec: fix-seating-order, « Une table complète : attendre une place »): a player who
// finds no robot's seat waits, in his order, for the next deal — seated then on a robot's seat, else on a seat added up
// to the game's largest size (the host's setting follows, said); at once while no deal is on the table; never at the
// Hold'em. Another number of seats (« Un autre nombre de places »): the players keep their seats, the neutral robots'
// seats go first, then those keeping a departed player's seat.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEATS_FREED } from '../../src/activities/cards/table.js';
import { seeded } from './fixture.js';
import { HOST, people, setup } from './seating-setup.js';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }); // the robots never play unless the test says
  seeded(31);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type T = Awaited<ReturnType<typeof setup>>;
const waiting = (t: T) => t.rt.slots.cards.waiting.map(id => Object.values(people).find(p => p.id === id)!.name);
/** The players of `game` at `n` seats, seated in this order. */
async function seated(game: 'tdc' | 'tarot' | 'holdem' | 'coinche', n: number | null, names: string[]) {
  const t = await setup();
  await t.choose(game, n);
  for (const p of names) expect(await t.join(p)).toBe('ok');
  return t;
}

describe('a table full of players: waiting for a seat', () => {
  it('Trou du cul: during a round and while its results are shown, they wait; the next round seats them', async () => {
    const t = await seated('tdc', 3, ['Léa', 'Malo', 'Zoé']);
    await t.table.deal(t.rt, 'tdc');
    expect(await t.join('Ana')).toBe('waiting');
    expect(await t.join('Ana')).toBe('waiting'); // asked again: still waiting, said once
    expect(t.lines().filter(l => l === 'Ana attend une place à la table.')).toHaveLength(1);
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé']);
    t.rt.slots.tdc!.turn = null; // the round over, its results shown
    expect(await t.join('Hugo')).toBe('waiting');
    expect(waiting(t)).toEqual(['Ana', 'Hugo']);
    expect(t.table.view(t.rt, people.Ana!.id).waiting).toEqual([people.Ana!.id, people.Hugo!.id]);

    await t.table.deal(t.rt, 'tdc'); // the next round: the table grows for them, before it is dealt
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo']);
    expect(Object.keys(t.rt.slots.tdc!.hands)).toHaveLength(5);
    expect(waiting(t)).toEqual([]);
    expect(t.rt.slots.cards.settings.tdc).toBe(5);
    expect(t.lines()).toEqual(
      expect.arrayContaining([
        'La table passe à 5 places : 2 joueurs attendaient une place.',
        'Ana, qui attendait, prend la place 4.',
        'Hugo, qui attendait, prend la place 5.',
      ]),
    );
    expect(t.members.setPlaying).toHaveBeenCalledWith(t.rt, people.Ana!.id, true);
  });

  it('a seat freed during a round waits for the next deal; a newcomer goes behind, but his own seat is his', async () => {
    const t = await seated('tdc', 3, ['Léa', 'Malo', 'Zoé']);
    await t.table.deal(t.rt, 'tdc');
    expect(await t.join('Ana')).toBe('waiting');
    await t.leave('Léa'); // a robot plays her hand: Ana still waits (Léa may come back to it)
    expect(waiting(t)).toEqual(['Ana']);
    expect(await t.join('Hugo')).toBe('waiting'); // behind Ana, though a robot's seat is free
    expect(await t.join('Léa')).toBe('ok'); // her own seat, her hand
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé']);
    await t.leave('Léa');
    t.rt.slots.tdc!.turn = null;
    await t.table.deal(t.rt, 'tdc'); // Ana and Hugo seated: Léa's seat and one added
    expect(t.seats().sort()).toEqual(['Ana', 'Hugo', 'Malo', 'Zoé']);
    expect(t.rt.slots.cards.settings.tdc).toBe(4);
  });

  it('Tarot at 5, the most: they wait until a player leaves, seated at the deal after it, in their order', async () => {
    const t = await seated('tarot', 5, ['Léa', 'Malo', 'Zoé', 'Ana', 'Hugo']);
    await t.table.deal(t.rt, 'tarot');
    expect(await t.join('Kim')).toBe('waiting');
    expect(await t.join('Noé')).toBe('waiting');
    await t.leave('Léa');
    t.rt.slots.tarot!.phase = 'done';
    await t.table.deal(t.rt, 'tarot');
    expect(t.seats()).toEqual(['Kim', 'Malo', 'Zoé', 'Ana', 'Hugo']);
    expect(waiting(t)).toEqual(['Noé']);
    expect(t.lines()).toContain('Kim, qui attendait, prend la place 1.');
    expect(t.rt.slots.cards.settings.tarot).toBe(5);
  });

  it('before the first deal: a seat added at once; at the most, the first seat freed goes to the first waiting', async () => {
    const t = await seated('tarot', 4, ['Léa', 'Malo', 'Zoé', 'Ana']);
    expect(await t.join('Hugo')).toBe('ok'); // Tarot à 5 at once
    expect(t.rt.slots.cards.settings.tarot).toBe(5);
    expect(await t.join('Kim')).toBe('waiting');
    await t.leave('Malo');
    expect(t.seats()).toEqual(['Léa', 'Kim', 'Zoé', 'Ana', 'Hugo']);
    expect(waiting(t)).toEqual([]);
  });

  it('Coinche: seated at the next deal of the game, on the seat a player left', async () => {
    const t = await seated('coinche', null, ['Léa', 'Malo', 'Zoé', 'Ana']);
    await t.table.deal(t.rt, 'coinche');
    expect(await t.join('Hugo')).toBe('waiting');
    await t.leave('Zoé');
    expect(waiting(t)).toEqual(['Hugo']);
    await t.table.dealing(t.rt); // the game's next deal starts
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Hugo', 'Ana']);
  });

  it.each([
    ['« Ne plus attendre »', (t: T) => t.leave('Ana'), "Ana n'attend plus de place à la table."],
    ['away from the room', (t: T) => t.cards.left(t.rt, people.Ana!.id), "Ana n'attend plus de place à la table."],
    ['another activity', (t: T) => t.chat(), SEATS_FREED.activity],
    ['another game', (t: T) => t.choose('tarot'), SEATS_FREED.game],
  ])('no longer waiting: %s', async (_, stop, line) => {
    const t = await seated('tdc', 3, ['Léa', 'Malo', 'Zoé']);
    await t.table.deal(t.rt, 'tdc');
    await t.join('Ana');
    await stop(t);
    expect(waiting(t)).toEqual([]);
    expect(t.lines().at(-1)).toBe(line);
  });

  it('the Hold’em: never waiting — « full », before its first deal as during a game', async () => {
    const t = await seated('holdem', 2, ['Léa', 'Malo']);
    expect(await t.join('Ana')).toBe('full');
    await t.table.deal(t.rt, 'holdem');
    expect(await t.join('Ana')).toBe('full');
    expect(waiting(t)).toEqual([]);
    expect(t.rt.slots.cards.seats).toHaveLength(2);
  });
});

describe('another number of seats: only robots lose a seat, the neutral ones first', () => {
  /** Trou du cul at 6: Léa, Ana (she left), Malo, Zoé, then two robots no player held. */
  async function six() {
    const t = await seated('tdc', 6, ['Léa', 'Ana', 'Malo', 'Zoé']);
    await t.leave('Ana');
    return t;
  }

  it('fewer: the neutral robots’ seats go; the players keep theirs, Ana’s seat still hers', async () => {
    const t = await six();
    await t.settings.players(t.rt, HOST, 'tdc', 4);
    expect(t.seats()).toEqual(['Léa', '-', 'Malo', 'Zoé']);
    expect(await t.join('Ana')).toBe('ok');
    expect(t.seats()).toEqual(['Léa', 'Ana', 'Malo', 'Zoé']);
    expect(t.lines().at(-1)).toBe('Ana reprend sa place.');
  });

  it('no neutral robot left: the seat kept for Ana goes, and her memory of it', async () => {
    const t = await six();
    await t.settings.players(t.rt, HOST, 'tdc', 3);
    expect(t.seats()).toEqual(['Léa', 'Malo', 'Zoé']);
    expect(t.rt.slots.cards.seats.some(s => s.holder === people.Ana!.id)).toBe(false);
    expect(t.unflagged()).toEqual(['Ana']); // only her own leaving
  });

  it('chosen during a round: from the next deal, with the activity too (« Trou du cul à 4 »)', async () => {
    const t = await six();
    await t.table.deal(t.rt, 'tdc');
    await t.choose('tdc', 4);
    expect(t.rt.slots.cards.seats).toHaveLength(6);
    t.rt.slots.tdc!.turn = null;
    await t.table.deal(t.rt, 'tdc');
    expect(t.seats()).toEqual(['Léa', '-', 'Malo', 'Zoé']);
    expect(t.rt.slots.cards.seats.map(s => s.id)).toEqual(['s0', 's1', 's2', 's3']);
  });
});
