// Where each command serves (openspec: update-chat-commands, decision 10): the server's rule, read in the room's state —
// a command that doesn't serve is neither in the « / » list, nor its argument suggested, nor in the unknown command's
// note, and running it says why (nothing sent). One context per case; contextOf builds it from the room.
import { cardsChoice, type ActivityChoice, type MemberView, type MessageView, type RoomState } from '@slopesque/shared';
import type { VoteResult } from '@slopesque/engines';
import { describe, expect, test } from 'vitest';
import { argSuggestions, commandSuggestions, contextOf, runCommand } from './index';
import type { CommandContext } from './registry';
import { cardsView, diskView, message, roomState, vote as running } from '../../../testing/room';

const NOW = 1_000_000_000,
  MIN = 60_000;
const member = (id: string, name: string, over: Partial<MemberView> = {}) =>
  ({ id, name, presence: 'here', awaySince: null, ...over }) as MemberView;
const members = [member('me', 'Toi'), member('h', 'Hugo'), member('l', 'Léa')];
/** A player at the Chat; Hugo hosts it, here. */
const base: CommandContext = {
  members,
  me: 'me',
  host: false,
  hostId: 'h',
  activity: { activity: 'chat' },
  now: NOW,
  voting: false,
  cards: { playing: false, late: null },
  played: { seats: { tdc: 4, tarot: 5, holdem: 6, coinche: 4 }, diskMode: 'ray' },
};
const at = (over: Partial<CommandContext>): CommandContext => ({ ...base, ...over });
const away = (ms: number) => [member('me', 'Toi'), member('h', 'Hugo', { presence: 'away', awaySince: NOW - ms })];
const list = (c: CommandContext) => commandSuggestions('/', c)?.map(s => s.code);
const said = (text: string, c: CommandContext) => {
  const o = runCommand(text, c);
  return o.do === 'note' ? o.text : o.do;
};
const LATE = { seat: 's2', player: 'l', seconds: 31 };
const VOTE = 'Un vote est déjà en cours dans le chat : attends sa fin.';

describe('where each command serves', () => {
  test('a player at the Chat, the host here: /activity, /credit-social, /effet', () => {
    expect(list(base)).toEqual(['activity', 'apps', 'credit-social', 'effet']);
    expect(said('/nimporte', base)).toBe(
      'Commande inconnue : /nimporte. Commandes : /activity, /apps, /credit-social, /effet.',
    );
  });

  test.each<[string, CommandContext, string]>([
    ['I host', at({ host: true, hostId: 'me' }), "Tu es déjà l'hôte."],
    ['the host here', base, "L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min."],
    [
      'the host away for 2 min',
      at({ members: away(2 * MIN) }),
      "L'hôte est absent depuis 2 min : tu pourras prendre sa place dans 3 min.",
    ],
    ['the host away for 5 min', at({ members: away(5 * MIN) }), 'send'],
    ['the host gone from the room', at({ hostId: 'x' }), 'send'],
    ['no host', at({ hostId: null }), 'send'],
  ])('/hote — %s', (_, c, outcome) => {
    expect(said('/hote', c)).toBe(outcome);
    expect(list(c)!.includes('hote')).toBe(outcome === 'send');
  });

  test.each<[string, CommandContext, string]>([
    ['at the Chat', base, '/kick ne sert que pendant une partie de cartes.'],
    [
      'at the cards, no round',
      at({ activity: cardsChoice('tdc'), cards: { playing: false, late: null } }),
      '/kick ne sert que pendant une partie de cartes.',
    ],
    [
      'a round, nobody late',
      at({ activity: cardsChoice('tdc'), cards: { playing: true, late: null } }),
      'Personne ne fait attendre la table : /kick vise le joueur dont le tour dure depuis 30 s.',
    ],
    ['a vote running', at({ activity: cardsChoice('tdc'), cards: { playing: true, late: LATE }, voting: true }), VOTE],
    ['a player late', at({ activity: cardsChoice('tdc'), cards: { playing: true, late: LATE } }), 'send'],
  ])('/kick — %s', (_, c, outcome) => {
    expect(said('/kick', c)).toBe(outcome);
    expect(list(c)!.includes('kick')).toBe(outcome === 'send');
  });

  test('/credit-social: another player in the room', () => {
    const alone = at({ members: [member('me', 'Toi')], hostId: 'me', host: true });
    expect(said('/credit-social', alone)).toBe('/credit-social sert avec un autre joueur : tu es seul dans le salon.');
    expect(list(alone)).toEqual(['activity', 'apps', 'effet']);
    expect(argSuggestions('/credit-social ', alone)).toEqual([]);
  });

  test('/activity: not for a player while a vote runs; the host always', () => {
    const voting = at({ voting: true });
    expect(said('/activity', voting)).toBe(VOTE);
    expect(said('/activity cartes tarot 5', voting)).toBe(VOTE);
    expect(argSuggestions('/activity ', voting)).toEqual([]);
    expect(list(voting)).toEqual(['apps', 'credit-social', 'effet']);
    expect(said('/activity', at({ voting: true, host: true, hostId: 'me' }))).toBe('open');
  });

  test('/effet: always', () => {
    expect(said('/effet confetti', at({ members: [member('me', 'Toi')], voting: true }))).toBe('send');
  });
});

describe('the activity played, chosen again', () => {
  const tarot5 = at({ activity: cardsChoice('tarot', 5) });
  test.each<[string, CommandContext, string]>([
    ['/activity cartes tarot 5', tarot5, 'Déjà en cours : Tarot à 5.'],
    ['/activity cartes tarot', tarot5, 'open'], // no number: the window on its row, another number to choose
    ['/activity cartes tarot 4', tarot5, 'send'], // the game played, other settings
    ['/activity cartes coinche', at({ activity: cardsChoice('coinche') }), 'Déjà en cours : Coinche.'],
    ['/activity roulette', at({ activity: { activity: 'wheel' } }), 'Déjà en cours : Roulette.'],
    [
      '/activity demi-disque rayon',
      at({ activity: { activity: 'disk', mode: 'ray' } }),
      'Déjà en cours : Demi-disque · Rayon libre.',
    ],
    ['/activity demi-disque amphi', at({ activity: { activity: 'disk', mode: 'ray' } }), 'send'],
  ])('%j — %s', (text, c, outcome) => {
    expect(said(text, c)).toBe(outcome);
  });

  test('what would change nothing is not suggested', () => {
    const codes = (draft: string, c: CommandContext) => argSuggestions(draft, c)?.map(s => s.code);
    expect(codes('/activity cartes tarot ', tarot5)).toEqual(['cartes tarot 4']);
    expect(codes('/activity cartes ', tarot5)).toContain('cartes tarot'); // its other number stays
    expect(codes('/activity cartes ', at({ activity: cardsChoice('coinche') }))).not.toContain('cartes coinche');
    expect(codes('/activity r', at({ activity: { activity: 'wheel' } }))).toEqual([]);
    expect(codes('/activity cartes holdem ', base)).toEqual([2, 3, 4, 5, 6, 7, 8].map(n => `cartes holdem ${n}`));
  });
});

describe('contextOf', () => {
  test('the room as the commands read it, at the server time given', () => {
    const vote = (result?: VoteResult) => message({ kind: 'vote', data: { vote: running(result && { result }) } });
    const settings = { ...cardsView().settings, ...base.played.seats };
    const room = (messages: MessageView[], activity: ActivityChoice): RoomState => ({
      ...roomState({}),
      host: 'h',
      members,
      activity,
      chat: { messages, more: false, start: 'begin', after: null },
      cards: cardsView({ playing: true, late: LATE, settings }),
      disk: diskView({ pending: { mode: 'amphi' } }),
    });
    const c = contextOf(room([vote('yes'), vote()], cardsChoice('tdc')), 'me', NOW);
    expect(c).toMatchObject({ host: false, hostId: 'h', now: NOW, voting: true, cards: { playing: true, late: LATE } });
    expect(c.played).toEqual({ seats: settings, diskMode: 'amphi' });
    expect(contextOf(room([vote('no')], { activity: 'chat' }), 'h', NOW)).toMatchObject({ host: true, voting: false });
  });
});
