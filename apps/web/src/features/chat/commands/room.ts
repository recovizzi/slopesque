// The room's roles: /hote (openspec: game-session, Rôle d'hôte — the host's place, taken when he is away for 5 min;
// the server says why not, and when) and /kick (openspec: card-games — a vote to make the player who keeps the table
// waiting leave it; the server checks the round and the player).
import { send, type Command } from './registry';

export const host: Command = {
  id: 'host',
  code: 'hote',
  names: ['hote', 'host'],
  hint: "prendre la place de l'hôte (absent depuis 5 min)",
  read: () => ({
    complete: true,
    outcome: send('host:ask', {}, v => (v === 'already' ? "Tu es déjà l'hôte." : '')),
  }),
};

export const kick: Command = {
  id: 'kick',
  code: 'kick',
  names: ['kick'],
  hint: 'faire quitter la table au joueur qui ne joue plus depuis 30 s (vote)',
  read: arg => ({ complete: true, outcome: send('kick:ask', { name: arg || null }) }),
};
