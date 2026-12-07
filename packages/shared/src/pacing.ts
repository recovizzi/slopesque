// How long the tables' animations take, which the robots wait for before they move (the server waits, the web
// animates: ui/holdem-anim.ts and the other tables show each step for these durations). All in ms.

/** The robots' delay (`ROBOT_DELAY_MS`) that the Hold'em durations are given for: the animations are scaled by
 *  delay / ROBOT_PACE_BASE, so a slower server setting slows the wait with it. */
export const ROBOT_PACE_BASE = 900;
export const robotPace = (delayMs: number) => delayMs / ROBOT_PACE_BASE;

/** Hold'em: the deal of a new hand (two cards to each player in hand, the blinds, a level-up shown for 1.8 s). */
export const holdemDealMs = (inHand: number, levelUp: boolean) =>
  inHand * 2 * 90 + 380 + 380 + 300 + (levelUp ? 1800 : 0);
/** Hold'em: a new street's cards on the board. */
export const HOLDEM_STREET_MS = 450 + 3 * 260 + 380 + 450 + 300;
/** What a showdown shows before the next hand: the board run out when it was (`revealed`, not for a hand won
 *  uncontested), each pot read 2.8 s (at least one), the pay, the pots and who took them, and 2 s for each player out. */
export function holdemShowdownMs(
  result: { uncontested: boolean; awards: number; out: number } | null,
  revealed: boolean,
) {
  const run = result && !result.uncontested && revealed ? 5 * 260 + 830 : 0;
  const read =
    450 + run + 2800 * Math.max(1, result?.awards ?? 0) + 650 + (!result || result.uncontested ? 1200 : 2000);
  return read + 2000 * (result?.out ?? 0);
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
