import { describe, expect, it } from 'vitest';
import {
  coinchePause,
  HOLDEM_STREET_MS,
  HOLDEM_T,
  holdemDealMs,
  holdemShowdownMs,
  robotPace,
  tarotPause,
  tdcPause,
} from './pacing.js';

describe('the pauses the robots take for the tables’ animations', () => {
  it('scales Hold’em’s durations by the robots’ delay over 900 ms', () => {
    expect(robotPace(900)).toBe(1);
    expect(robotPace(450)).toBe(0.5);
  });

  it('pins the Hold’em table’s step durations', () => {
    expect(HOLDEM_T).toEqual({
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
    });
  });

  it('gives the deal, the street and the showdown the durations the tables show', () => {
    expect(holdemDealMs(6, false)).toBe(6 * 180 + 1060);
    expect(holdemDealMs(6, true)).toBe(6 * 180 + 1060 + 1800);
    expect(HOLDEM_STREET_MS).toBe(2360);
    // a hand won uncontested: one pot read, no board run out
    expect(holdemShowdownMs({ uncontested: true, awards: 1, out: 0 }, true)).toBe(450 + 2800 + 650 + 1200);
    // shown down, the board run out, two pots, a player out
    expect(holdemShowdownMs({ uncontested: false, awards: 2, out: 1 }, true)).toBe(
      450 + 2130 + 5600 + 650 + 2000 + 2000,
    );
    expect(holdemShowdownMs({ uncontested: false, awards: 1, out: 0 }, false)).toBe(450 + 2800 + 650 + 2000);
    expect(holdemShowdownMs(null, false)).toBe(450 + 2800 + 650 + 1200);
  });

  it('takes the longest of the things the table shows first', () => {
    expect(tarotPause({ took: true, called: true, trickTaken: true })).toBe(2.6);
    expect(tarotPause({ took: false, called: true, trickTaken: true })).toBe(3.4);
    expect(tarotPause({ took: false, called: false, trickTaken: true })).toBe(2.4);
    expect(tarotPause({ took: false, called: false, trickTaken: false })).toBe(1);
    expect(coinchePause({ contract: true, coinche: true, trickTaken: true, belote: true })).toBe(3.2);
    expect(coinchePause({ contract: false, coinche: true, trickTaken: true, belote: true })).toBe(2.4);
    expect(coinchePause({ contract: false, coinche: false, trickTaken: true, belote: true })).toBe(2.4);
    expect(coinchePause({ contract: false, coinche: false, trickTaken: false, belote: true })).toBe(1.8);
    expect(coinchePause({ contract: false, coinche: false, trickTaken: false, belote: false })).toBe(1);
    expect(tdcPause(true)).toBe(1.6);
    expect(tdcPause(false)).toBe(1);
  });
});
