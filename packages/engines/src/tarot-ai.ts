// The Tarot's robots (openspec: card-games, Robots honnêtes ; Niveau des robots). A robot decides only from its seat's
// view (tarotView): its hand, the cards fallen, the bids, the chien shown, the poignées, the partner once revealed.
// From them it keeps a memory — who can't follow a suit, who has no trump left or none above a rank, who is probably
// on its side — and plays by the classic rules of the game: load the tricks its side is sure to take, give nothing to
// the other side, win cheaply with a card that stays master, save the Petit, use the 21 on a rich trick, get rid of the
// Excuse before the end. Levels: « facile » makes mistakes and bids shy; « moyen » plays these rules with a little
// chance; « fort » also plays the rest of the deal on several possible deals of the cards it can't see (consistent with
// what it saw) and keeps the card that does best on average (perfect-information Monte Carlo).
import { BIDS, isBout, legal, type Bid, type TCard, type Tarot } from './tarot.js';
import type { Level, Rng } from './tarot-ai/base.js';
import { aiBid, aiCall, aiDiscard, aiHandful } from './tarot-ai/bidding.js';
import { playByLooking } from './tarot-ai/look.js';
import { remember } from './tarot-ai/memory.js';
import { playByRules } from './tarot-ai/rules.js';

export { LEVELS, type Level, type Rng } from './tarot-ai/base.js';
export { aiBid, aiCall, aiChelem, aiDiscard, aiHandful, strength } from './tarot-ai/bidding.js';

// ------------------------------------------------------------------ the decision
/** What a robot does now (its seat's view, its level): a bid, a call, an écart or a card (with a poignée shown before
 *  its first card). `play` is the engine's (to simulate at « fort »). */
export function decide(
  t: Tarot,
  me: string,
  level: Level,
  rng: Rng,
  play: (w: Tarot, id: string, c: TCard) => boolean,
): { bid: Bid } | { call: string } | { discard: TCard[] } | { play: TCard; handful: 1 | 2 | 3 | null } {
  if (t.phase === 'bid') return { bid: aiBid(t, me, level, rng) };
  if (t.phase === 'call') return { call: aiCall(t) };
  if (t.phase === 'dog') return { discard: aiDiscard(t) };
  const m = remember(t, me),
    handful = aiHandful(t, me, level, rng);
  if (level === 'facile' && rng() < 0.35) {
    // a beginner's mistake: any card, but never a bout thrown away
    const cards = legal(t, me),
      plain = cards.filter(c => !isBout(c) || cards.length === 1);
    return { play: plain[Math.floor(rng() * plain.length)] ?? cards[0]!, handful };
  }
  const card = level === 'fort' ? playByLooking(m, rng, play) : playByRules(m, rng);
  return { play: card, handful };
}

export const mult = (b: Exclude<Bid, 'pass'>) => BIDS[b].mult;
