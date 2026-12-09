// How long the tables' animations take, which the robots wait for before they move (the server waits, the web
// animates: features/cards/holdem/holdem-anim.tsx and the other tables show each step for these durations). All in ms.

/** The robots' delay (`ROBOT_DELAY_MS`) that the Hold'em durations are given for: the animations are scaled by
 *  delay / ROBOT_PACE_BASE, so a slower server setting slows the wait with it. */
export const ROBOT_PACE_BASE = 900;
export const robotPace = (delayMs: number) => delayMs / ROBOT_PACE_BASE;

/** The Hold'em table's steps, as the web shows them: chips flying to the felt (`chips`), the bets gathered to the pot
 *  (`gather`), a card's flight (`card`) and the gap between the board's cards (`cardGap`), the gap between two dealt
 *  cards (`deal`), a card turned over (`turn`), a pot's winning hand read (`read`), the pot paid (`pay`), the blinds
 *  up announced (`levelUp`), a player out announced (`out`). */
export const HOLDEM_T = {
  chips: 380,
  gather: 450,
  card: 380,
  cardGap: 260,
  deal: 90,
  turn: 450,
  read: 2800,
  pay: 650,
  levelUp: 1800,
  out: 2000,
} as const;
const T = HOLDEM_T;
/** What the server adds after a step's animations before a robot moves. */
const SLACK = 300;

/** Hold'em: the deal of a new hand (two cards to each player in hand, the blinds, a level-up announced). */
export const holdemDealMs = (inHand: number, levelUp: boolean) =>
  inHand * 2 * T.deal + T.card + T.chips + SLACK + (levelUp ? T.levelUp : 0);
/** Hold'em: a new street's cards on the board. */
export const HOLDEM_STREET_MS = T.gather + 3 * T.cardGap + T.card + T.turn + SLACK;
/** What a showdown shows before the next hand: the board run out when it was (`revealed`, not for a hand won
 *  uncontested), each pot read (at least one), the pay, the pots and who took them (1.2 s uncontested, else 2 s), and
 *  each player out announced. */
export function holdemShowdownMs(
  result: { uncontested: boolean; awards: number; out: number } | null,
  revealed: boolean,
) {
  const run = result && !result.uncontested && revealed ? 5 * T.cardGap + T.card + T.turn : 0;
  const read =
    T.gather + run + T.read * Math.max(1, result?.awards ?? 0) + T.pay + (!result || result.uncontested ? 1200 : 2000);
  return read + T.out * (result?.out ?? 0);
}

/** Tarot: how many robot delays to wait after a step, for what the table shows first: the take (2.6), the called card
 *  (3.4), the trick taken (2.4); else 1. */
export const tarotPause = (step: { took: boolean; called: boolean; trickTaken: boolean }) =>
  step.took ? 2.6 : step.called ? 3.4 : step.trickTaken ? 2.4 : 1;

/** Coinche: how many robot delays to wait after a step: the contract (3.2), a coinche (2.4), the trick taken (2.4),
 *  the belote (1.8); else 1. */
export const coinchePause = (step: { contract: boolean; coinche: boolean; trickTaken: boolean; belote: boolean }) =>
  step.contract ? 3.2 : step.coinche ? 2.4 : step.trickTaken ? 2.4 : step.belote ? 1.8 : 1;

/** Tout-du-cul: a trick just taken is seen 1.6 robot delays before the next lead. */
export const tdcPause = (trickJustTaken: boolean) => (trickJustTaken ? 1.6 : 1);
