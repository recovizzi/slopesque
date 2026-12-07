// /apps (openspec: add-personal-apps, « Commande /apps »): the apps launcher (alone, or « menu », its first suggestion,
// exactly as the « Applis » bubble opens it), or an app opened directly (`/apps sondage`). Every app of the registry
// gets its argument from it — the slug of its name, accents and case left out, or its id —, so a new app needs no code
// here. A « Bientôt » app is said, not opened (unless the device tries them: apps/catalog.ts openable).
import { APPS, openable, type AppDef, type AppId } from '../../apps/catalog';
import { norm, say, type ArgSuggestion, type Command, type CommandOutcome } from './registry';

const MENU = 'menu';
/** What is typed for an app: the name as `norm` reads it, hyphenated (« paquets-de-cartes »). */
const slug = (a: AppDef) => norm(a.name).replace(/ /g, '-');
const matches = (a: AppDef, n: string) => n === norm(a.name) || n === a.id;
const open = (app: AppId | null): CommandOutcome => ({ do: 'apps', app });

function suggest(arg: string): ArgSuggestion[] {
  const n = norm(arg);
  if (APPS.some(a => matches(a, n)) || (n.startsWith(MENU) && n !== MENU) || n === MENU) return [];
  const menu = MENU.startsWith(n)
    ? [{ label: MENU, hint: 'ouvrir le menu des applications', arg: MENU, run: true }]
    : [];
  return [
    ...menu,
    ...APPS.filter(a => !n || norm(a.name).startsWith(n) || a.id.startsWith(n)).map(a => ({
      label: slug(a),
      hint: openable(a.id) ? `ouvrir ${a.name}` : `${a.name} (bientôt)`,
      arg: slug(a),
    })),
  ];
}

export const apps: Command = {
  id: 'apps',
  code: 'apps',
  names: ['apps', 'applis', 'applications'],
  hint: 'ouvrir les applications (/apps sondage)',
  suggest,
  read(arg) {
    const n = norm(arg);
    if (!n || n === MENU) return { complete: !!n, outcome: open(null) };
    const a = APPS.find(x => matches(x, n));
    if (!a)
      return {
        complete: false,
        outcome: say(`Application inconnue : « ${arg} ». Par exemple : /apps menu, /apps ${slug(APPS[0]!)}.`),
      };
    if (!openable(a.id)) return { complete: true, outcome: say(`${a.name} arrive bientôt : pas encore ouvrable.`) };
    return { complete: true, outcome: open(a.id) };
  },
};
