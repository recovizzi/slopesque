// /apps (openspec: add-personal-apps): the launcher, an app of the registry by its slug, « Bientôt » said, unknown said.
import { expect, test } from 'vitest';
import { APPS } from '../../apps/catalog';
import { argSuggestions, runCommand } from './index';
import type { CommandContext } from './registry';

const ctx: CommandContext = {
  members: [],
  me: 'me',
  host: false,
  hostId: null,
  activity: { activity: 'chat' },
  now: 0,
  voting: false,
  cards: { playing: false, late: null },
  played: { seats: { tdc: 4, tarot: 5, holdem: 6, coinche: 4 }, diskMode: 'ray' },
};
const run = (t: string) => runCommand(t, ctx);

test('alone or « menu »: the launcher; « sondage »: the Sondage app', () => {
  expect(run('/apps')).toEqual({ do: 'apps', app: null });
  expect(run('/apps menu')).toEqual({ do: 'apps', app: null });
  expect(run('/Applis MENU')).toEqual({ do: 'apps', app: null });
  expect(run('/apps sondage')).toEqual({ do: 'apps', app: 'poll' });
  expect(run('/apps Sondage')).toEqual({ do: 'apps', app: 'poll' });
  expect(run('/apps navigateur')).toEqual({ do: 'apps', app: 'web' }); // openspec add-browser-app
});

test('every app of the registry by its slug (accents, case, hyphens left out), soon ones said', () => {
  for (const a of APPS) {
    const slug = a.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, '-');
    const o = run(`/apps ${slug}`);
    if (a.status === 'ready') expect(o).toEqual({ do: 'apps', app: a.id });
    else expect(o).toEqual({ do: 'note', text: `${a.name} arrive bientôt : pas encore ouvrable.` });
  }
  expect(run('/apps texte-riche')).toEqual({ do: 'apps', app: 'text' }); // openspec add-richtext-app
  expect(run('/apps ma-petite-histoire')).toEqual({ do: 'apps', app: 'book' }); // openspec add-book-app
  expect(run('/apps Ma Petite Histoire')).toEqual({ do: 'apps', app: 'book' });
  expect(run('/apps book')).toEqual({ do: 'apps', app: 'book' });
  expect(run('/apps Mon-ESN')).toMatchObject({ do: 'note' });
});

test('unknown: said', () => {
  expect(run('/apps nimporte')).toMatchObject({ do: 'note', text: expect.stringContaining('Application inconnue') });
});

test('suggestions: « menu » first, then each app of the registry', () => {
  const s = argSuggestions('/apps ', ctx)!;
  expect(s.map(x => x.code)).toEqual([
    'menu',
    ...APPS.map(a => a.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, '-')),
  ]);
  expect(s[0]).toMatchObject({ run: true, fill: '/apps menu' });
  expect(argSuggestions('/apps son', ctx)!.map(x => x.code)).toEqual(['sondage']);
  expect(argSuggestions('/apps sondage ', ctx)).toEqual([]);
});
