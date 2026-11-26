// Admin commands: the rooms (rooms:create, rooms:validate, rooms:list, rooms:delete).
import { normalizeKey } from '@slopesque/engines';
import { UserError } from '../errors.js';
import type { Command } from './context.js';

export const roomCommands: Record<string, Command> = {
  'rooms:create': async ({ str, rooms, log }) => {
    const r = await rooms.create(str('key'), str('name') ?? '');
    await log(r.key, { name: r.name });
    console.log(`Salon créé : ${r.key}${r.name ? ` (${r.name})` : ''}`);
  },
  'rooms:validate': async ({ args, str, rooms, log }) => {
    const key = normalizeKey(args[0] ?? '');
    if (!key) throw new UserError('Une clé a la forme XXXX-XXXX : lettres et chiffres, sans I, L, O, 0 ni 1.');
    const r = await rooms.create(key, str('name') ?? '');
    await log(r.key, { name: r.name, validated: true });
    console.log(
      `Salon validé : ${r.key}${r.name ? ` (${r.name})` : ''}. Le joueur qui l'attendait peut cliquer « Réessayer ».`,
    );
  },
  'rooms:list': async ({ str, rooms, date }) => {
    const list = await rooms.list(str('search'));
    if (!list.length) console.log('Aucun salon.');
    for (const r of list)
      console.log(
        `${r.key}  ${String(r.players).padStart(3)} joueur(s)  activité ${date(r.last_activity_at)}  ${r.name}`,
      );
  },
  'rooms:delete': async ({ args, confirm, rooms, log }) => {
    const key = normalizeKey(args[0] ?? '');
    const room = key ? await rooms.byKey(key) : null;
    if (!room) throw new UserError('Aucun salon avec cette clé.');
    const what = `${room.key}${room.name ? ` (${room.name})` : ''}`;
    if (!(await confirm(`Supprimer ${what} et tout son contenu ? Suppression définitive : aucune sauvegarde.`))) {
      console.log('Annulé.');
      return;
    }
    await rooms.delete(room.key);
    await log(room.key);
    console.log(`Salon ${room.key} supprimé.`);
  },
};
