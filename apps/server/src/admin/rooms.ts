// Admin commands: the rooms (rooms:create, rooms:validate, rooms:list, rooms:delete).
import { normalizeKey } from '@slopesque/engines';
import { UserError } from '../errors.js';
import { command, type Command } from './context.js';

export const roomCommands: Record<string, Command> = {
  'rooms:create': command(
    '[--key XXXX-XXXX] [--name …]',
    'crée un salon (clé tirée au hasard si absente) et affiche sa clé',
    async ({ str, store, log }) => {
      const r = await store.create(str('key'), str('name') ?? '');
      await log(r.key, { name: r.name });
      console.log(`Salon créé : ${r.key}${r.name ? ` (${r.name})` : ''}`);
    },
  ),
  'rooms:validate': command(
    '<clé> [--name …]',
    "valide un salon qu'un joueur a « créé » (en attente) : le crée sur le serveur avec sa clé",
    async ({ args, str, store, log }) => {
      const key = normalizeKey(args[0] ?? '');
      if (!key) throw new UserError('Une clé a la forme XXXX-XXXX : lettres et chiffres, sans I, L, O, 0 ni 1.');
      const r = await store.create(key, str('name') ?? '');
      await log(r.key, { name: r.name, validated: true });
      console.log(
        `Salon validé : ${r.key}${r.name ? ` (${r.name})` : ''}. Le joueur qui l'attendait peut cliquer « Réessayer ».`,
      );
    },
  ),
  'rooms:list': command('[--search …]', 'les salons : joueurs, dernière activité', async ({ str, store, date }) => {
    const list = await store.list(str('search'));
    if (!list.length) console.log('Aucun salon.');
    for (const r of list)
      console.log(
        `${r.key}  ${String(r.players).padStart(3)} joueur(s)  activité ${date(r.last_activity_at)}  ${r.name}`,
      );
  }),
  'rooms:delete': command(
    '<clé> [--yes]',
    "supprime le salon et tout ce qu'il contient (définitif : aucune sauvegarde)",
    async ({ args, confirm, store, log }) => {
      const key = normalizeKey(args[0] ?? '');
      const room = key ? await store.byKey(key) : null;
      if (!room) throw new UserError('Aucun salon avec cette clé.');
      const what = `${room.key}${room.name ? ` (${room.name})` : ''}`;
      if (!(await confirm(`Supprimer ${what} et tout son contenu ? Suppression définitive : aucune sauvegarde.`))) {
        console.log('Annulé.');
        return;
      }
      await store.delete(room.key);
      await log(room.key);
      console.log(`Salon ${room.key} supprimé.`);
    },
  ),
};
