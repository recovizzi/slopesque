// Votes launched from the chat (openspec: chat-activity, Votes dans le chat): 2 minutes, the voters are the players
// connected at the start (not the one a /kick is about), it counts when at least half of them voted (rounded up), the
// majority wins (a tie: no), one vote at a time per room; who launches it votes yes; anyone may change his vote.
export const VOTE_MS = 2 * 60_000;
export const KICK_AFTER_MS = 30_000;

export type VoteKind = 'activity' | 'kick';
export type VoteResult = 'yes' | 'no' | 'quorum' | 'cancelled';
export interface Vote {
  kind: VoteKind;
  by: string;
  target?: string; // kick: the player to make leave the table
  choice?: Record<string, unknown>; // activity: what is proposed
  label: string; // after the name of who launched it: « propose de passer au Tarot à 5 »
  yesVoters: string[];
  noVoters: string[];
  voters: string[];
  deadline: number;
  result?: VoteResult;
}

export const needed = (v: Pick<Vote, 'voters'>) => Math.ceil(v.voters.length / 2);

export function startVote(
  v: Omit<Vote, 'yesVoters' | 'noVoters' | 'voters' | 'deadline'>,
  connected: string[],
  now = Date.now(),
): Vote {
  const voters = connected.filter(id => !(v.kind === 'kick' && id === v.target));
  return { ...v, yesVoters: voters.includes(v.by) ? [v.by] : [], noVoters: [], voters, deadline: now + VOTE_MS };
}

/** A vote cast (or changed); `done` when everyone has voted (the vote then ends at once). */
export function castVote(v: Vote, who: string, yes: boolean): { vote: Vote; done: boolean } | null {
  if (v.result || !v.voters.includes(who)) return null;
  const next = { ...v, yesVoters: v.yesVoters.filter(x => x !== who), noVoters: v.noVoters.filter(x => x !== who) };
  (yes ? next.yesVoters : next.noVoters).push(who);
  return { vote: next, done: next.yesVoters.length + next.noVoters.length === next.voters.length };
}

export function closeVote(v: Vote, now = Date.now()): Vote {
  if (v.result) return v;
  const n = v.yesVoters.length + v.noVoters.length;
  return {
    ...v,
    deadline: Math.min(v.deadline, now),
    result: n < needed(v) ? 'quorum' : v.yesVoters.length > v.noVoters.length ? 'yes' : 'no',
  };
}
