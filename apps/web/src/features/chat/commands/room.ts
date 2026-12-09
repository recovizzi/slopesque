// The room's roles: /hote (openspec: game-session, Rôle d'hôte — the host's place, taken when he is away for 5 min)
// and /kick (openspec: card-games — a vote to make the player who keeps the table waiting leave it). Each serves only
// where the server would accept it (openspec: update-chat-commands, decision 10): its reason said otherwise.
import { hostGone, hostStays } from '@slopesque/shared';
import { send, type Command } from './registry';

/** Another vote can't start while one runs (the server's Votes.launch). */
export const VOTE_BUSY = 'Un vote est déjà en cours dans le chat : attends sa fin.';

export const host: Command = {
  id: 'host',
  code: 'hote',
  names: ['hote', 'host'],
  hint: "prendre la place de l'hôte (absent depuis 5 min)",
  /** Not mine already; the host away for 5 min or more, gone from the room, or none (the server's RoomHost.ask). */
  when({ host: mine, hostId, members, now }) {
    if (mine) return "Tu es déjà l'hôte.";
    const h = hostId ? members.find(m => m.id === hostId) : undefined;
    return !hostId || hostGone(h, now) ? null : hostStays(h!, now);
  },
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
  /** A round of cards played, a player whose turn has lasted 30 s, no vote running (the server's askKick). */
  when({ activity, cards, voting }) {
    if (activity.activity !== 'cards' || !cards.playing) return '/kick ne sert que pendant une partie de cartes.';
    if (!cards.late) return 'Personne ne fait attendre la table : /kick vise le joueur dont le tour dure depuis 30 s.';
    return voting ? VOTE_BUSY : null;
  },
  read: arg => ({ complete: true, outcome: send('kick:ask', { name: arg || null }) }),
};
