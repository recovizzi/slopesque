// The Texas Hold'em's table in words and numbers (no DOM): amounts, the chips' looks and piles, the betting (the sizes
// of a raise, what my clicked chips make), what I hold, the banks and the crown, the lines of the table (its header,
// under the middle, the pot, my hint), the hand's end, the watcher's way in. The rules of the game: engines' Holdem.
import { Holdem as H } from '@slopesque/engines';
import { joinLabel, type JoinSeats } from '../model';

type G = H.Holdem;
type C = H.HCard;

/** An amount: « 1 000 ». */
export const fmt = (n: number) => n.toLocaleString('fr-FR');
export const STREETS: Record<H.Street, string> = {
  preflop: 'Avant le flop',
  flop: 'Flop',
  turn: 'Turn',
  river: 'River',
  showdown: 'Abattage',
};
const ACTS: Record<H.Act, string> = {
  fold: 'Couché',
  check: 'Parole',
  call: 'Suit',
  bet: 'Mise',
  raise: 'Relance',
  allin: 'Tapis',
  sb: 'Petite blinde',
  bb: 'Grosse blinde',
};
/** A place: « 1re », « 2e »… */
export const placeName = (p: number) => (p === 1 ? '1re' : `${p}e`);
const plural = (n: number) => (n > 1 ? 's' : '');
export const sum = (vs: number[]) => vs.reduce((x, y) => x + y, 0);

// ------------------------------------------------------------------ chips
/** The chips' colours: 5 white, 25 red, 100 black, 500 purple, 1 000 yellow, 5 000 blue. */
export const CHIP_LOOK: Record<number, { fill: string; edge: string; ink: string; name: string }> = {
  5: { fill: '#f4f1e8', edge: '#2f6fd0', ink: '#1c1b19', name: 'blanc' },
  25: { fill: '#c62828', edge: '#fff', ink: '#fff', name: 'rouge' },
  100: { fill: '#232323', edge: '#fff', ink: '#fff', name: 'noir' },
  500: { fill: '#6a3fb5', edge: '#fff', ink: '#fff', name: 'violet' },
  1000: { fill: '#e6b800', edge: '#fffbe6', ink: '#3d2f00', name: 'jaune' },
  5000: { fill: '#1e6fd9', edge: '#fff', ink: '#fff', name: 'bleu' },
};
/** A chip's look (an unknown value: the white one's). */
export const chipLook = (v: number) => CHIP_LOOK[v] ?? CHIP_LOOK[5]!;
/** The value written on a chip: « 25 », « 1k ». */
export const chipLabel = (v: number) => (v >= 1000 ? `${v / 1000}k` : String(v));
/** A pile of one value: the chips drawn (up to `max`), the count written beyond, its title. */
export const pileOf = (v: number, n: number, max: number) => ({
  shown: Math.min(n, max),
  more: n > max ? `×${n}` : null,
  title: `${n} jeton${plural(n)} de ${fmt(v)}`,
});
/** The chips clicked, as they were (four 25 stay four red chips), from the biggest. */
export const grouped = (vs: number[]): [number, number][] =>
  [...new Set(vs)].sort((a, b) => b - a).map(v => [v, vs.filter(x => x === v).length]);
/** A chip clicked in my rack: on my bet, unless it is more than my bank. */
export const addChip = (pending: number[], v: number, stack: number) =>
  sum(pending) + v <= stack ? [...pending, v] : pending;
/** A size of raise chosen (`v` on top of my bet): my bet in the fewest chips. */
export const presetChips = (v: number, stack: number) =>
  H.chipsOf(Math.min(stack, v)).flatMap(([c, n]) => Array<number>(n).fill(c));

// ------------------------------------------------------------------ betting
/** The sizes of a raise (its total): the minimum, half the pot, the pot (after calling), all-in. */
export function sizes(g: G, me: string) {
  const o = H.options(g, me);
  if (!o?.raise) return null;
  const owe = o.call,
    pot = H.pot(g),
    clamp = (x: number) => Math.min(o.raise!.max, Math.max(o.raise!.min, Math.round(x / H.UNIT) * H.UNIT));
  return { min: o.raise.min, half: clamp(g.current + (pot + owe) / 2), pot: clamp(g.current + pot + owe), max: o.raise.max };
}

/** What my clicked chips make: the move they'd be (and its button), or why not yet. */
export function pendingMove(g: G, me: string, pending: number): { move: H.Move | null; label: string } {
  const o = H.options(g, me);
  if (!o || pending <= 0) return { move: null, label: 'Clique tes jetons pour miser' };
  const bet = g.bets[me] ?? 0,
    max = bet + (g.stacks[me] ?? 0),
    to = Math.min(max, bet + pending);
  if (to >= max && max > bet) return { move: { act: 'allin' }, label: `Tapis ${fmt(max)}` };
  if (to < g.current) return { move: null, label: `Encore ${fmt(g.current - to)} pour suivre` };
  if (to === g.current) return { move: { act: 'call' }, label: `Suivre ${fmt(o.call)}` };
  if (!o.raise) return { move: null, label: 'Plus de relance possible : suis' };
  if (to < o.raise.min) return { move: null, label: `Relance minimum : ${fmt(o.raise.min)}` };
  return { move: { act: 'raise', to }, label: `${g.current === 0 ? 'Miser' : 'Relancer à'} ${fmt(to)}` };
}

/** The call button: speak (nothing to pay), call, or call with everything I have. */
export const callLabel = (o: H.Options, stack: number) =>
  o.check ? 'Parler' : o.call >= stack ? `Suivre — tapis ${fmt(o.call)}` : `Suivre ${fmt(o.call)}`;
/** All-in is more than calling: its own button. */
export const allinApart = (g: G, me: string, o: H.Options) => o.allin > g.current && o.allin > (g.bets[me] ?? 0) + o.call;

/** What I hold, in words: before the flop « As et Roi, assortis » / « Paire de 8 », then the best hand. */
export function holding(g: G, me: string) {
  const h = g.holes[me];
  if (!h || h.length < 2 || h[0]!.r === 0) return '';
  if (!g.board.length) {
    const [a, b] = [...h].sort((x, y) => y.r - x.r) as [C, C];
    return a.r === b.r
      ? H.handName(H.evaluate(h))
      : `${H.rankName(a.r)} et ${H.rankName(b.r)}${a.s === b.s ? ', assortis' : ''}`;
  }
  return H.handName(H.evaluate([...h, ...g.board]));
}

/** My hint when I can't bet: out, folded, the hand ending, all-in, or waiting. */
export function waitWhy(g: G, me: string) {
  if (g.out.includes(me)) return `Éliminé : ${placeName(g.places[me] ?? 0)} place. Tu regardes la fin de la partie.`;
  if (g.folded.includes(me)) return 'Couché : attends la main suivante.';
  if (g.street === 'showdown') return 'Main suivante dans un instant…';
  if (g.inHand.includes(me) && (g.stacks[me] ?? 0) === 0) return 'Tapis : les cartes vont parler.';
  return 'Attends ton tour…';
}

// ------------------------------------------------------------------ the seats
export const winners = (g: G) => g.result?.awards.flatMap(a => a.winners) ?? [];
/** The hands turned over at the end (not when the others folded). */
export const showdown = (g: G) => g.street === 'showdown' && !!g.result && !g.result.uncontested;
/** A bank on the table: during the payment (`pay`), without what the pot is bringing it. */
export const bank = (g: G, s: string, pay: boolean) => (g.stacks[s] ?? 0) - (pay ? (g.result?.won[s] ?? 0) : 0);
/** The biggest bank (not when all are equal): its crown. */
export function leaders(g: G, pay: boolean) {
  const live = g.seats.filter(s => !g.out.includes(s)),
    banks = live.map(s => bank(g, s, pay) + (g.bets[s] ?? 0)),
    top = Math.max(...banks);
  return banks.every(b => b === top) ? new Set<string>() : new Set(live.filter((_, i) => banks[i] === top));
}
/** A seat's last move on its place (« Relance à 60 », « Couché »…: its kind, its words), not the blinds. */
export function lastAct(g: G, s: string) {
  const a = g.last[s];
  if (!a || a.act === 'sb' || a.act === 'bb') return null;
  const label =
    a.act === 'raise' || a.act === 'bet' ? `${ACTS[a.act]}${a.act === 'raise' ? ' à' : ''} ${fmt(a.amount)}` : ACTS[a.act];
  return { kind: a.act, label };
}
/** A hole card's look at the showdown (before the pot is paid): in the winning five, or dimmed. */
export function holeLook(g: G, s: string, cd: C, pay: boolean) {
  if (!showdown(g) || pay || !cd.r) return null;
  return (g.result!.best[s]?.five ?? []).includes(cd.id) && winners(g).includes(s) ? 'is-best' : 'is-dim';
}
/** The board's cards in the winning five, at the showdown (null: no showdown shown). */
export function boardBest(g: G, pay: boolean) {
  if (!showdown(g) || pay) return null;
  return new Set(g.result!.best[g.result!.awards[0]?.winners[0] ?? '']?.five ?? []);
}
/** A seat's hand named at the showdown. */
export const handShown = (g: G, s: string, pay: boolean) => (showdown(g) && !pay && g.result?.best[s]?.name) || null;

/** A seat's two cards on the table: the card (null: its back), its look at the showdown, just turned over (it flips);
 *  a new element each hand (`key`), as the flights hide it, then turn it over, by its place. */
export function holeLooks(g: G, s: string, pay: boolean, fresh: ReadonlySet<string>) {
  return (g.holes[s] ?? []).map((cd, i) => ({
    key: `${g.startedAt}-${g.hand}-${i}`,
    card: cd.r ? cd : null,
    look: holeLook(g, s, cd, pay),
    turned: fresh.has(`${s}:${i}`),
  }));
}
export type HoleLook = ReturnType<typeof holeLooks>[number];

/** What another seat shows around the table, in plain values (its place is drawn again only when one changes): its
 *  state, its bank and what it won, the button and the blinds, its cards (not out, folded or outside the hand), its
 *  hand named or its last move, its bet. */
export function seatLook(g: G, s: string, pay: boolean, fresh: ReadonlySet<string>) {
  const out = g.out.includes(s),
    folded = g.folded.includes(s),
    won = pay ? 0 : (g.result?.won[s] ?? 0),
    hand = out ? null : handShown(g, s, pay),
    last = out || hand || won ? null : lastAct(g, s);
  return {
    out,
    folded,
    won,
    place: g.places[s] ?? 0,
    turn: g.turn === s,
    bank: bank(g, s, pay),
    dealer: !g.over && s === g.button,
    blind: g.over ? null : s === g.sbSeat ? 'PB' : s === g.bbSeat ? 'GB' : null,
    holes: out || folded || !g.inHand.includes(s) ? [] : holeLooks(g, s, pay, fresh),
    hand,
    actKind: last?.kind ?? null,
    actLabel: last?.label ?? null,
    bet: g.bets[s] ?? 0,
  };
}
export type SeatLook = ReturnType<typeof seatLook>;

// ------------------------------------------------------------------ the lines of the table
/** The header's blinds: their amounts, when they go up. */
export function blinds(g: G) {
  const left = g.settings.every ? g.settings.every - ((g.hand - 1) % g.settings.every) : 0;
  return {
    text: `blindes ${fmt(g.sb)} / ${fmt(g.bb)}${left === 1 ? ' (dernière main)' : ''}`,
    title: `Blindes ${fmt(g.sb)} / ${fmt(g.bb)}${left ? ` : elles montent dans ${left} main${plural(left)}` : ' (fixes)'}`,
  };
}

/** Who takes a pot: « Tu remportes 300 », « Léa remporte 300 », « Léa et Malo se partagent 300 ». */
export function takes(ws: string[], amount: number, me: string, name: (s: string) => string) {
  if (ws.length > 1) return `${ws.map(name).join(' et ')} se partagent ${fmt(amount)}`;
  return ws[0] === me ? `Tu remportes ${fmt(amount)}` : `${name(ws[0]!)} remporte ${fmt(amount)}`;
}

/** The line under the middle (shown at the game's end, or when the cards run out): the hand's end, the street. */
export function pileText(g: G, me: string, name: (s: string) => string, pay: boolean) {
  if (g.over) return 'Points : 10 × (places − sa place)';
  const r = g.result;
  if (g.street === 'showdown' && r) {
    if (pay) return r.uncontested ? 'Les autres se sont couchés' : 'Abattage : les mains sont retournées';
    if (r.uncontested) return `${takes(r.awards[0]!.winners, r.awards[0]!.amount, me, name)} : les autres se sont couchés`;
    return r.awards
      .map(a => `${takes(a.winners, a.amount, me, name)} avec ${a.hand.charAt(0).toLowerCase() + a.hand.slice(1)}`)
      .join(' · ');
  }
  if (g.revealed) return 'Tapis : plus personne ne peut miser, les cartes sortent';
  return `${STREETS[g.street]}${g.current ? ` · mise à suivre ${fmt(g.current)}` : ''}`;
}

/** The pot in chips: what the past rounds collected (this round's bets are still in front of the players; during the
 *  payment, the pots being paid), the amount said, the side pots made by an all-in for less. */
export function potState(g: G, pay: boolean) {
  const chips =
    pay && g.result
      ? sum(g.result.awards.map(a => a.amount))
      : H.pot(g) - sum(Object.values(g.bets));
  const live = g.inHand.filter(s => !g.folded.includes(s)),
    top = Math.max(0, ...live.map(s => g.paid[s] ?? 0));
  const side = pay ? 0 : new Set(live.filter(s => g.stacks[s] === 0 && (g.paid[s] ?? 0) < top).map(s => g.paid[s])).size;
  return { chips, total: pay ? chips : H.pot(g), side };
}
/** « dont 2 pots annexes ». */
export const sidePots = (n: number) => `dont ${n} pot${plural(n)} annexe${plural(n)}`;

/** A pot's name when there are several: the main one, a side one (numbered from 2 side pots). */
export const potName = (side: number, pots: number) =>
  side ? `pot annexe${pots > 2 ? ` ${side}` : ''}` : 'pot principal';

/** The hand's end in the foreground: what it says above (folded, the pot's name, or the showdown) and who takes it. */
export function handTitle(r: H.HandResult, award: H.Award, pots: number) {
  if (r.uncontested) return 'Les autres se sont couchés';
  if (pots < 2) return 'Abattage';
  const n = potName(award.side, pots);
  return n.charAt(0).toUpperCase() + n.slice(1);
}
export function handWho(award: H.Award, me: string, name: (s: string) => string) {
  if (award.winners.length > 1) return `${award.winners.map(name).join(' et ')} se partagent`;
  return award.winners[0] === me ? 'Tu remportes' : `${name(award.winners[0]!)} remporte`;
}

/** The seats by final place, the winner first. */
export const byPlace = (g: G) => [...g.seats].sort((a, b) => (g.places[a] ?? 99) - (g.places[b] ?? 99));

/** The watcher's button and why: take back my seat (its chips), a robot's, or none left in the game. */
export function joinText(s: JoinSeats) {
  const why = s.mine
    ? 'Un robot joue ta place depuis que tu as quitté la table : reprends-la avec ses jetons.'
    : s.free
      ? `${s.free} place${plural(s.free)} en jeu ${s.free > 1 ? 'sont jouées' : 'est jouée'} par un robot : prends-en une, avec ses jetons ; ta place à la fin de la partie te donne des points.`
      : 'Toutes les places en jeu sont prises par des joueurs.';
  return { label: joinLabel(s), why };
}

/** The others' cards just turned over between two views of the same hand (« seat:i »): they flip, once. */
export function turnedOver(a: Dealt | null | undefined, b: Dealt, mine: string | undefined) {
  const f = new Set<string>();
  if (!a || a.hand !== b.hand || a.startedAt !== b.startedAt) return f;
  for (const [seat, h] of Object.entries(b.holes))
    h.forEach((cd, i) => {
      if (seat !== mine && cd.r && !a.holes[seat]?.[i]?.r) f.add(`${seat}:${i}`);
    });
  return f;
}
type Dealt = { hand: number; startedAt: number; holes: Record<string, { r: number }[]> };
