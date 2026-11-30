// The chat's commands over their registry (openspec: code-architecture, « Commandes du chat déclarées une fois »): every
// name typed once, the « / » list, what is suggested after a command, when Enter sends it, and what running it does —
// one table per question, for every command; a command made up here proves what any new one gets.
import type { MemberView } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { argSuggestions, COMMANDS, commandSuggestions, isComplete, runCommand } from './index';
import * as registry from './registry';

const members = [
  { id: 'me', name: 'Toi' },
  { id: 'h', name: 'Hugo' },
  { id: 'l', name: 'Léa' },
  { id: 'a', name: 'Ana Maria' },
] as MemberView[];
const ctx = { members, me: 'me', host: false, activity: 'chat' as const };
const labels = (draft: string) => argSuggestions(draft, ctx)?.map(s => s.code) ?? null;

describe('the registry', () => {
  test('every command: a unique id and code, its code among its names, no name twice', () => {
    const names = COMMANDS.flatMap(c => c.names);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(COMMANDS.map(c => c.id)).size).toBe(COMMANDS.length);
    for (const c of COMMANDS) expect(c.names).toContain(registry.norm(c.code));
  });

  test.each([
    ['/', ['activity', 'hote', 'credit-social', 'kick', 'effet']],
    ['/c', ['credit-social']],
    ['/ACT', ['activity']],
    ['/x', []],
    ['/activity ', null],
    ['/activité', null],
    ['bonjour', null],
  ])('the « / » list for %j', (draft, codes) => {
    expect(commandSuggestions(draft)?.map(s => s.code) ?? null).toEqual(codes);
  });
});

describe('what follows a command', () => {
  test.each([
    ['/activity ', ['menu', 'chat', 'demi-disque', 'sondage', 'roulette', 'cartes', 'low-tide']],
    ['/activity m', ['menu']],
    ['/activity menu ', []],
    ['/activity car', ['cartes']],
    ['/activity cartes ', ['cartes trou-du-cul', 'cartes tarot', 'cartes coinche', 'cartes holdem']],
    ['/activity cartes tarot ', ['cartes tarot 4', 'cartes tarot 5']],
    ['/activity sondage ', []],
    ['/effet ', ['firework', 'confetti', 'hit', 'tomato', 'hammer', 'screamer']],
    ['/effet tomato ', ['Toi', 'Hugo', 'Léa', 'Ana Maria']],
    ['/effet tomato hu', ['Hugo']],
    ['/effet firework ', []],
    ['/credit-social ', ['Hugo', 'Léa', 'Ana Maria']],
    ['/credit-social Hugo ', ['Hugo +10', 'Hugo +50', 'Hugo +100', 'Hugo -10', 'Hugo -50']],
    ['/credit-social Hugo +5', []],
    ['/hote ', null],
    ['/kick ', null],
    ['/nimporte ', null],
    ['/activity', null],
  ])('%j suggests %j', (draft, expected) => {
    expect(labels(draft)).toEqual(expected);
  });

  test('a suggestion fills the command as typed; « menu » runs it at once', () => {
    const [menu, chat] = argSuggestions('/Activité ', ctx)!;
    expect(menu).toEqual({
      code: 'menu',
      cmd: 'ouvrir le menu des activités',
      fill: '/Activité menu',
      arg: true,
      run: true,
    });
    expect(chat).toMatchObject({ fill: '/Activité chat', arg: true });
    expect(chat!.run).toBeUndefined();
    expect(argSuggestions('/effets ham', ctx)![0]!.fill).toBe('/effets hammer ');
  });

  test.each([
    ['/activity menu', true],
    ['/activity cartes tarot', true],
    ['/activity cartes', false],
    ['/activity xyz', false],
    ['/activity ', false],
    ['/credit-social Hugo +5', true],
    ['/credit-social Hugo', false],
    ['/effet tomato Hugo', true],
    ['/effet tomato', false],
    ['/hote', false],
    ['/kick Hugo', false], // no suggestion to take: never asked
  ])('%j complete: %s', (draft, complete) => {
    expect(isComplete(draft, ctx)).toBe(complete);
  });
});

describe('running a command', () => {
  const open = (window: registry.CommandWindow) => ({ do: 'open', window });
  const note = (text: string) => ({ do: 'note', text });
  test.each([
    ['/activity', open({ kind: 'activity', at: null })],
    ['/activity menu', open({ kind: 'activity', at: null })],
    ['/activité MENU', open({ kind: 'activity', at: null })],
    ['/activity cartes', open({ kind: 'activity', at: 'cards' })],
    ['/activity demi-disque', open({ kind: 'activity', at: 'disk' })],
    [
      '/activity cartes tarot 5',
      {
        do: 'send',
        intent: 'activity:choose',
        body: { choice: { activity: 'cards', cardGame: 'tarot', tarotPlayers: 5 } },
      },
    ],
    [
      '/activity poker',
      { do: 'send', intent: 'activity:choose', body: { choice: { activity: 'cards', cardGame: 'holdem' } } },
    ],
    ['/activity Low Tide', { do: 'send', intent: 'activity:choose', body: { choice: { activity: 'lowtide' } } }],
    ['/credit-social', open({ kind: 'credit', to: null })],
    ['/credit-social hu', open({ kind: 'credit', to: 'h' })],
    ['/credit_social Hugo + 5', { do: 'send', intent: 'credit:give', body: { to: 'h', delta: 5 } }],
    ['/credit-social Zed +5', note('Joueur inconnu : « Zed ». Par exemple : /credit-social Hugo +100.')],
    [
      '/effet',
      note(
        'Effets : /effet firework, /effet confetti (ou confetti Léa), /effet hit Léa, /effet tomato Léa, ' +
          '/effet hammer Léa, /effet screamer.',
      ),
    ],
    ['/effet hit ana', { do: 'send', intent: 'effect:play', body: { kind: 'hit', target: 'a', pic: null } }],
    ['/effet screamer 😱', { do: 'scream', emoji: '😱' }],
    ['/effet hit', note('/effet hit vise un joueur : par exemple /effet hit Toi.')],
    ['/kick', { do: 'send', intent: 'kick:ask', body: { name: null } }],
    ['/kick Hugo', { do: 'send', intent: 'kick:ask', body: { name: 'Hugo' } }],
    [
      '/nimporte quoi',
      note('Commande inconnue : /nimporte. Commandes : /activity, /hote, /credit-social, /kick, /effet.'),
    ],
  ])('%j', (text, outcome) => {
    expect(runCommand(text, ctx)).toMatchObject(outcome);
  });

  test('« menu » followed by more: not understood', () => {
    expect(runCommand('/activity menu x', ctx)).toMatchObject({
      do: 'note',
      text: expect.stringMatching(/^Activité inconnue : « menu x »/),
    });
  });

  test("/hote: the server's answer said only when I already host", () => {
    const o = runCommand('/HÔTE', ctx);
    expect(o).toMatchObject({ do: 'send', intent: 'host:ask', body: {} });
    if (o.do !== 'send' || o.intent !== 'host:ask') throw new Error('host:ask');
    expect(o.said!('already')).toBe("Tu es déjà l'hôte.");
    expect(o.said!('taken')).toBe('');
  });
});

describe('a command made up: what any new one gets from its declaration', () => {
  const dice: registry.Command = {
    id: 'dice',
    code: 'des',
    names: ['des', 'dice'],
    hint: 'lancer un dé',
    when: c => (c.activity === 'cards' ? 'Pas pendant les cartes.' : null),
    suggest: arg => ['6', '20'].filter(f => f.startsWith(arg.trim())).map(f => ({ label: f, hint: `d${f}`, arg: f })),
    read: arg => ({ complete: /^\d+$/.test(arg), outcome: registry.say(`d${arg || 6}`) }),
  };
  const list = [dice];
  test('its line in « / », its suggestions, when Enter sends it, its outcome', () => {
    expect(registry.commandSuggestions(list, '/d')).toEqual([{ code: 'des', cmd: 'lancer un dé' }]);
    expect(registry.argSuggestions(list, '/Dés 2', ctx)).toEqual([
      { code: '20', cmd: 'd20', fill: '/Dés 20', arg: true },
    ]);
    expect(registry.isComplete(list, '/dice 20', ctx)).toBe(true);
    expect(registry.runCommand(list, '/dice', ctx)).toEqual({ do: 'note', text: 'd6' });
  });
  test('where it does not serve: its reason; unknown: the list names it', () => {
    expect(registry.runCommand(list, '/des 6', { ...ctx, activity: 'cards' })).toEqual({
      do: 'note',
      text: 'Pas pendant les cartes.',
    });
    expect(registry.runCommand(list, '/de', ctx)).toEqual({
      do: 'note',
      text: 'Commande inconnue : /de. Commandes : /des.',
    });
  });
});
