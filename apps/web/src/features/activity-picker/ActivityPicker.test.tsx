// The /activity window: four kinds with their picture, the current one marked, a kind's formats (a card game with its
// numbers of players, the table's chosen; the game played marked « en cours », greyed with its reason at the same
// number), what a choice does.
import { cardsChoice, type ActivityChoice } from '@slopesque/shared';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { ActivityPicker } from './ActivityPicker';
import { formatView, howText, kindOff, kindsOf } from './kinds';

const KINDS = kindsOf();

const noop = () => {};
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
const played = { seats: { tdc: 4, tarot: 5, holdem: 6, coinche: 4 }, diskMode: 'ray' as const };
const picker = (
  kind: string | null,
  activity: ActivityChoice,
  host = true,
  busy = false,
  game: 'tarot' | null = null,
) =>
  html(
    <ActivityPicker
      kind={kind}
      game={game}
      activity={activity}
      played={played}
      seated={0}
      host={host}
      busy={busy}
      onKind={noop}
      onPick={noop}
      onClose={noop}
    />,
  );

test('every kind, its picture, the current one', () => {
  const s = picker(null, { activity: 'wheel' });
  expect(count(s, /class="choice tile with-media act-tile"/g)).toBe(4);
  expect(count(s, /<svg class="act-art"/g)).toBe(4);
  expect(count(s, /aria-current="true"/g)).toBe(1);
  expect(s).toContain('<span class="tag act-now">en cours</span>');
  expect(s).toContain(
    'class="modal lg act-picker" role="dialog" aria-modal="true" aria-label="Changer d&#x27;activité"',
  );
  expect(s).toContain('aria-label="Fermer"');
});

test("a kind's formats; locked for a player while a vote runs", () => {
  const s = picker('cards', { activity: 'chat' }, false, true);
  expect(count(s, /class="choice act-format"/g)).toBe(4);
  expect(count(s, /<button class="choice act-format" type="button" disabled=""/g)).toBe(4);
  expect(s).toContain('class="note act-how is-busy"');
  expect(s).toContain('← Toutes les activités');
});

test('the kinds', () => {
  expect(KINDS.map(k => k.id)).toEqual(['disk', 'wheel', 'chat', 'cards']);
  expect(KINDS.some(kindOff)).toBe(false);
  expect(howText(true, true)).toBe("Tu es l'hôte : l'activité change tout de suite.");
  expect(howText(false, true)).toBe('Un vote est déjà en cours dans le chat : attends sa fin.');
});

test("the card games with their numbers of players, the table's chosen; the game played marked, the same greyed", () => {
  const s = picker('cards', cardsChoice('tarot', 5));
  expect(count(s, /class="seg-group xs wrap"/g)).toBe(3); // not the Coinche: 4 only
  expect(s).toContain('aria-label="Nombre de joueurs : Tarot"');
  expect(s).toMatch(/aria-pressed="true"[^>]*data-seats="5"/); // the table's number for the Tarot
  expect(s).toMatch(/aria-pressed="true"[^>]*data-seats="6"/); // and for the Hold'em
  expect(count(s, /aria-current="true"/g)).toBe(1);
  expect(s).toContain('Tarot<span class="tag act-format-now">en cours</span>');
  expect(s).toContain('En cours à 5 joueurs : choisis un autre nombre pour changer.');
  expect(count(s, /<button class="choice act-format" type="button" disabled=""/g)).toBe(1);
  expect(s).toContain('Choisis le nombre de joueurs, puis le jeu');
});

test('never fewer seats than the players seated at the game played (fix-seating-order)', () => {
  const now = cardsChoice('tdc', 5),
    tdc = cardsChoice('tdc'),
    at5 = { ...played, seats: { ...played.seats, tdc: 5 } };
  expect.soft(formatView(tdc, now, at5, 4, 5).why).toBe('5 joueurs sont assis : pas moins de 5 places.');
  expect.soft(formatView(tdc, now, at5, 3, 4).why).toBe('4 joueurs sont assis : pas moins de 4 places.');
  expect.soft(formatView(tdc, now, at5, 4, 4).why).toBeNull(); // as many seats as players: the robot goes
  expect.soft(formatView(tdc, now, at5, 6, 5).why).toBeNull();
  // another game, or the cards not played: its table is set anew, every seat free
  expect.soft(formatView(cardsChoice('holdem'), now, at5, 2, 5).why).toBeNull();
  expect.soft(formatView(tdc, { activity: 'chat' }, at5, 3, 5).why).toBeNull();
});

test('a kind without a format, played: marked and greyed with its reason', () => {
  const s = picker(null, { activity: 'wheel' });
  expect(s).toContain('En cours : rien à changer.');
  expect(count(s, /disabled=""/g)).toBe(1);
});

test('formatView: the choice at the number chosen, the format played, why it would change nothing', () => {
  const tarot = cardsChoice('tarot'),
    now = cardsChoice('tarot', 5);
  expect(formatView(tarot, now, played, 4)).toEqual({ choice: cardsChoice('tarot', 4), current: true, why: null });
  expect(formatView(tarot, now, played, 5).why).toBe('En cours à 5 joueurs : choisis un autre nombre pour changer.');
  expect(formatView(cardsChoice('holdem'), now, played, 3)).toMatchObject({ current: false, why: null });
  expect(formatView(cardsChoice('coinche'), cardsChoice('coinche'), played, null).why).toBe(
    'En cours : rien à changer.',
  );
  const amphi = { activity: 'disk', mode: 'amphi' } as const;
  expect(formatView(amphi, { activity: 'disk', mode: null }, played, null)).toMatchObject({
    current: false,
    why: null,
  });
  expect(formatView({ activity: 'disk', mode: 'ray' }, { activity: 'disk', mode: null }, played, null)).toMatchObject({
    current: true,
    why: 'En cours : rien à changer.',
  });
});

test('opened on a card game (/activity cartes tarot): its row marked, the others not; the games in one list', () => {
  const s = picker('cards', { activity: 'chat' }, true, false, 'tarot');
  expect(count(s, /class="act-format-row is-asked"/g)).toBe(1);
  expect(s).toMatch(/class="act-format-row is-asked"><button class="choice act-format"[^>]*><b>Tarot/);
  expect(s).toContain('<ul class="act-formats">');
  expect(count(picker('cards', { activity: 'chat' }), /is-asked/g)).toBe(0);
});
