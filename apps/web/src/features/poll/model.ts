// The Sondage's view logic, without DOM (openspec: add-poll-app). The rules are the engines' (Poll:
// kinds, corners, ready…: the server's own); this file adds what only the panel needs: the draft being written
// and what is sent of it, where the gradient draws its slider or polygon, its labels and its answers, the heatmap's pixels
// and colours, and the times and counts shown.
import { Poll } from '@slopesque/engines';
import type { GifRef } from '@slopesque/shared';
import { moveItem } from '../../design';

export type Point = Poll.Point;
export type PollKind = Poll.PollKind;

// ------------------------------------------------------------------ the draft (a player writes the poll)
/** A choice's picture while writing: what is shown, and how the server finds it (an image uploaded for the poll, a
 *  sticker of the room, a GIF's link). */
export interface DraftPic extends Poll.PollPic {
  mediaId?: string;
  stickerId?: string;
  gif?: GifRef;
}
/** The poll being written, as the app keeps it on the device: `pics` its choices' pictures (sent as `pictures`),
 *  `keys` name its rows (a row keeps its field and its picture when another is removed). */
export interface Draft extends Omit<Poll.PollDraft, 'pictures'> {
  pics: (DraftPic | null)[];
  keys: number[];
}

const withoutPictures = ({ pictures: _p, ...d }: Poll.PollDraft) => d;
let lastKey = 0;
const newKey = () => ++lastKey;
/** A draft found again (an app's memory, after a reload): its rows' keys are not given again. */
const above = (keys: number[]) => {
  lastKey = Math.max(lastKey, ...keys);
};

export const emptyDraft = (kind: PollKind = 'choices'): Draft => ({
  ...withoutPictures(Poll.emptyDraft(kind)),
  pics: [null, null],
  keys: [newKey(), newKey()],
});
export const setKind = (d: Draft, kind: PollKind): Draft => ({ ...d, kind });
export const setQuestion = (d: Draft, question: string): Draft => ({ ...d, question });
export const setChoice = (d: Draft, i: number, text: string): Draft => ({
  ...d,
  choices: d.choices.map((c, k) => (k === i ? text : c)),
});
export const setPic = (d: Draft, i: number, pic: DraftPic | null): Draft => ({
  ...d,
  pics: d.choices.map((_, k) => (k === i ? pic : (d.pics[k] ?? null))),
});
export const addChoice = (d: Draft): Draft => {
  if (d.choices.length >= Poll.MAX_CHOICES) return d;
  above(d.keys);
  return { ...d, choices: [...d.choices, ''], pics: [...d.pics, null], keys: [...d.keys, newKey()] };
};
export const removeChoice = (d: Draft, i: number): Draft => ({
  ...d,
  choices: d.choices.filter((_, k) => k !== i),
  pics: d.pics.filter((_, k) => k !== i),
  keys: d.keys.filter((_, k) => k !== i),
});
/** The row `from` moved to the place `to`, with its picture and its key (the other rows keep their order). */
export function moveChoice(d: Draft, from: number, to: number): Draft {
  if (from === to || from < 0 || to < 0 || from >= d.choices.length || to >= d.choices.length) return d;
  const move = <T>(a: T[]) => moveItem(a, from, to);
  return { ...d, choices: move(d.choices), pics: move(d.pics), keys: move(d.keys) };
}
/** `f` applied to the row named `key`, if it is still there (a picture arrives after its row was removed…). */
export const atRow = (d: Draft, key: number, f: (d: Draft, i: number) => Draft) => {
  const i = d.keys.indexOf(key);
  return i < 0 ? d : f(d, i);
};

/** The poll itself as `poll:post` sends it: no choices for free answers, pictures only for « Choix définis » (each as
 *  the server finds it). */
export const draftBody = (d: Draft) => ({
  kind: d.kind,
  question: d.question,
  choices: d.kind === 'free' ? [] : d.choices,
  pictures:
    d.kind === 'choices'
      ? d.pics.map(p =>
          p?.gif
            ? { gif: p.gif }
            : p?.stickerId
              ? { stickerId: p.stickerId }
              : p?.mediaId
                ? { mediaId: p.mediaId }
                : null,
        )
      : [],
});

/** `insert` typed over the selection [start, end) of `text`, cut at `max`: the new text and where the caret goes. */
export function insertAt(text: string, start: number, end: number, insert: string, max: number) {
  return { text: (text.slice(0, start) + insert + text.slice(end)).slice(0, max), caret: start + insert.length };
}

export const picOf = (p: { pictures?: (Poll.PollPic | null)[] }, i: number) => p.pictures?.[i] ?? null;

// ------------------------------------------------------------------ the gradient's drawing (SVG, 300 wide)
/** The slider (2 propositions) and the polygon (3+): fromSvg reads a click with the same numbers. */
export const LINE = { x0: 18, x1: 282, y: 20 };
export const SHAPE = { cx: 150, cy: 98, r: 64 };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** The answer at an SVG point of the gradient, or null outside the slider / the shape (toSvg's inverse). */
export function fromSvg(n: number, x: number, y: number): Point | null {
  if (n === 2) {
    const t = (x - LINE.x0) / (LINE.x1 - LINE.x0);
    return y < 2 || y > 38 || t < -0.04 || t > 1.04 ? null : [r3(clamp(t, 0, 1)), 0];
  }
  const p: Point = [(x - SHAPE.cx) / SHAPE.r, (y - SHAPE.cy) / SHAPE.r];
  return Poll.inside(p, Poll.corners(n)) ? [r3(p[0]), r3(p[1])] : null;
}

/** A point of the gradient (Poll.corners' coordinates) in the SVG. */
export const toSvg = (n: number, p: Point): Point =>
  n === 2 ? [LINE.x0 + (LINE.x1 - LINE.x0) * p[0], LINE.y] : [SHAPE.cx + SHAPE.r * p[0], SHAPE.cy + SHAPE.r * p[1]];
/** A coordinate as written in the SVG (one decimal). */
export const fx = (v: number) => v.toFixed(1);
/** The polygon's corners as an SVG `points` list. */
export const polygonPoints = (n: number) =>
  Poll.corners(n)
    .map(p => toSvg(n, p).map(fx).join(','))
    .join(' ');
/** An answer's dot: bigger on the slider. */
export const dotRadius = (n: number) => (n === 2 ? 6 : 4.5);
/** A proposition's name, cut to fit next to its corner. */
export const short = (s: string, n = 16) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const propositionName = (choices: string[], i: number) => choices[i] || `Proposition ${i + 1}`;

interface Label {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}
/** A label's character, in the drawing's units (11 px, semi-bold: the widest of the fonts in use). */
const CHAR = 6.8;
/** How many characters of a proposition's name fit at its place without leaving the drawing's 300 units (a corner on
 *  the side of the shape has less room than the top one; openspec: add-poll-app, 360 px), 16 at most. */
export const labelRoom = (l: Label) =>
  Math.max(
    6,
    Math.min(
      16,
      Math.floor((l.anchor === 'end' ? l.x : l.anchor === 'start' ? 300 - l.x : 2 * Math.min(l.x, 300 - l.x)) / CHAR),
    ),
  );
/** Where each proposition's name goes: under the ends of the slider; around the polygon, a little outside its corner
 *  (below the low corners, above the top one), anchored away from the centre. */
export function labelPlaces(n: number): Label[] {
  if (n === 2)
    return [
      { x: LINE.x0, y: 46, anchor: 'start' },
      { x: LINE.x1, y: 46, anchor: 'end' },
    ];
  return Poll.corners(n).map(p => {
    const [x, y] = toSvg(n, [p[0] * 1.16, p[1] * 1.16]);
    const dy = p[1] > 0.3 ? 5 : p[1] < -0.9 ? -2 : 0;
    return { x, y: y + 3 + dy, anchor: p[0] > 0.2 ? 'start' : p[0] < -0.2 ? 'end' : 'middle' };
  });
}

// ------------------------------------------------------------------ the heatmap
/** Cold (blue) → hot (red), for 0..1 (a temperature relative to the hottest, like the heatmap). */
export const heatColor = (v: number) => `hsl(${Math.round(230 * (1 - v))} 72% 48%)`;
/** A temperature's colour, relative to the hottest of the poll. */
export const tempColor = (value: number, values: number[]) => {
  const max = Math.max(0, ...values);
  return heatColor(max ? value / max : 0);
};

export function hslRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12,
    a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The heatmap's pixels (RGBA): a 1D strip of 200 under the slider, or 100 × 100 over the polygon's box; each answer
 *  a gaussian, the densest place red, nearly empty places transparent. */
export function heatPixels(n: number, pts: Point[]) {
  const one = n === 2,
    w = one ? 200 : 100,
    h = one ? 1 : 100,
    sigma = one ? 0.07 : 0.24;
  const at = (i: number, j: number): Point =>
    one ? [(i + 0.5) / w, 0] : [((i + 0.5) / w) * 2 - 1, ((j + 0.5) / h) * 2 - 1];
  const dens = new Float32Array(w * h);
  let max = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const p = at(i, j);
      const d = pts.reduce((s, q) => s + Math.exp(-(dist(p, q) ** 2) / (2 * sigma * sigma)), 0);
      dens[j * w + i] = d;
      max = Math.max(max, d);
    }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let k = 0; k < w * h; k++) {
    const v = max ? dens[k] / max : 0;
    const [r, g, b] = hslRgb(230 * (1 - v), 0.72, 0.5);
    data.set([r, g, b, v < 0.03 ? 0 : (0.2 + 0.7 * v) * 255], k * 4);
  }
  return { w, h, data };
}

// ------------------------------------------------------------------ times and counts
/** A poll's answer time: « 3 min », « 1 h ». */
export const fmtDuration = (s: number) => (s < 3600 ? `${s / 60} min` : `${s / 3600} h`);
/** « 1 réponse », « 3 réponses ». */
export const answers = (n: number) => `${n} réponse${n > 1 ? 's' : ''}`;
/** A choice's share of the answers, in whole %. */
export const percent = (value: number, total: number) => (total ? Math.round((100 * value) / total) : 0);

// ------------------------------------------------------------------ the gradient at the keyboard
/** The arrow keys' directions (the SVG's y goes down). */
export const ARROWS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
/** What a screen reader says of a point (aria-valuenow / aria-valuetext): on the slider, its share of each end
 *  (« Mer 20 % · Montagne 80 % »); in the shape, the nearest proposition and its share (« Est : 62 % »). */
export function pointValue(choices: string[], p: Point | null) {
  if (!p) return { now: 0, text: 'Aucun point placé' };
  const n = choices.length,
    s = Poll.shares(p, Poll.corners(n)).map(v => Math.round(v * 100));
  if (n === 2)
    return { now: s[1], text: `${propositionName(choices, 0)} ${s[0]} % · ${propositionName(choices, 1)} ${s[1]} %` };
  const best = s.indexOf(Math.max(...s));
  return { now: s[best], text: `${propositionName(choices, best)} : ${s[best]} %` };
}

// ------------------------------------------------------------------ a poll of the chat
/** « 1 vote », « 3 votes ». */
export const votes = (n: number) => `${n} vote${n > 1 ? 's' : ''}`;
/** The voters a chat poll expects, shown: the active members (connected, or seen within the week), at least the
 *  answers already in (a member who answered then fell out of the count still counts). */
export const expectedVoters = (active: number, answers: number) => Math.max(active, answers);
/** The players online now (the default minimum's half). */
export const onlineCount = (members: readonly { presence: string }[]) =>
  members.filter(m => m.presence === 'here').length;
/** A closed poll's last line: « Terminé · 4 réponses · validé (minimum 3 atteint) », or the votes it missed. */
export function closedVerdict(cp: { count: number; min: number; validated: boolean }) {
  return cp.validated
    ? { ok: true, text: `validé (minimum ${cp.min} atteint)` }
    : { ok: false, text: `non validé : il a manqué des votes (${cp.count} sur ${cp.min})` };
}
