// The Hold'em's game end in words (openspec card-games, « Résultats lisibles d'un coup d'œil »): who won, in how
// many hands, the short breakdown — the points by place (the engine's `placePoints`), the robots' none.
import { Holdem as H } from '@slopesque/engines';
import type { Step } from '../model';
import { byPlace, perPlace } from './model';

export function holdemTitle(g: H.Holdem, me: string, name: (s: string) => string) {
  const w = byPlace(g)[0]!;
  return w === me ? 'Tu gagnes la partie' : `${name(w)} gagne la partie`;
}
export const holdemOutcome = (g: H.Holdem) => `Partie en ${g.hand} main${g.hand > 1 ? 's' : ''}`;
export const holdemSteps = (bots: boolean): Step[] => [
  { label: 'Points', value: perPlace() },
  ...(bots ? [{ label: 'Robots', value: 'ne marquent pas' }] : []),
];
