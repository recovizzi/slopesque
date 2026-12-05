// What makes one JSON tree from another (kept-history.ts: an undo step from the step after it), by REFERENCE: the
// immutable snapshots share every part a change did not touch, so a part that is the same object (or the same
// primitive) is never written, and the walk stops there — its cost is the size of the change, not of the tree. Four
// forms:
//   { k: 'v', v }                     the value itself (a primitive, a new kind of value, an array without ids)
//   { k: 'o', set, drop }             an object: its keys that differ, each a delta of the other's; its keys gone
//   { k: 'l', order, set }            a list of objects with an `id` (layers, strokes, paths, frames): its ids in
//                                     order; the items that differ, each a delta of the other's item of that id
//   { k: 's', d: [dx, dy], fix }      x,y pairs all moved by the same amount (an ink layer re-centred on its strokes
//                                     moves every point): the move, and the values the float rounding puts apart
//                                     (`fix`: index, value, …) — exact, never an approximation
// Applying a delta never throws: a delta that doesn't fit its tree gives BAD (what it builds is checked by its user).
// Pure JSON in and out (no Map, no undefined): it is stored as it is.

export type Delta =
  | { k: 'v'; v: unknown }
  | { k: 'o'; set: Record<string, Delta>; drop: string[] }
  | { k: 'l'; order: string[]; set: Record<string, Delta> }
  | { k: 's'; d: [number, number]; fix: number[] };

/** A delta that doesn't fit the tree it is applied to. */
export const BAD: unique symbol = Symbol('bad delta');

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const idOf = (x: unknown) => (isObj(x) && typeof x.id === 'string' ? x.id : null);

/** The ids of a list of objects with distinct ids (null: not such a list). */
function idsOf(list: readonly unknown[]): string[] | null {
  const ids: string[] = [];
  for (const x of list) {
    const id = idOf(x);
    if (id === null) return null;
    ids.push(id);
  }
  return new Set(ids).size === ids.length ? ids : null;
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const numbers = (x: readonly unknown[]): x is number[] => x.every(v => typeof v === 'number');

/** `to` as `from`'s x,y pairs moved (null: not worth it, or not a move: more than a quarter of the values apart). */
function shift(from: readonly unknown[], to: readonly unknown[]): Delta | null {
  if (from.length !== to.length || from.length < 4 || from.length % 2 || !numbers(from) || !numbers(to)) return null;
  const d: [number, number] = [to[0] - from[0], to[1] - from[1]];
  const fix: number[] = [];
  for (let i = 0; i < to.length; i++) if (from[i] + d[i % 2] !== to[i]) fix.push(i, to[i]);
  return fix.length > to.length / 2 ? null : { k: 's', d, fix };
}

/** What makes `to` from `from` (null: they are the same). */
export function delta(from: unknown, to: unknown): Delta | null {
  if (from === to) return null;
  if (Array.isArray(from) && Array.isArray(to)) {
    const was = idsOf(from);
    const ids = was && idsOf(to);
    if (!was || !ids) return shift(from, to) ?? { k: 'v', v: to };
    const before = new Map(from.map((x, i) => [was[i], x]));
    const set: Record<string, Delta> = {};
    to.forEach((x, i) => {
      const d = before.has(ids[i]) ? delta(before.get(ids[i]), x) : { k: 'v' as const, v: x };
      if (d) set[ids[i]] = d;
    });
    return !Object.keys(set).length && sameList(was, ids) ? null : { k: 'l', order: ids, set };
  }
  if (isObj(from) && isObj(to)) {
    const set: Record<string, Delta> = {};
    for (const [key, v] of Object.entries(to)) {
      const d = Object.hasOwn(from, key) ? delta(from[key], v) : { k: 'v' as const, v };
      if (d) set[key] = d;
    }
    const drop = Object.keys(from).filter(key => !Object.hasOwn(to, key));
    return !Object.keys(set).length && !drop.length ? null : { k: 'o', set, drop };
  }
  return { k: 'v', v: to };
}

const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(s => typeof s === 'string');

/** `from`'s pairs moved by `d`, then `fix`ed. */
function moved(from: unknown, d: unknown, fix: unknown): unknown {
  if (!Array.isArray(from) || !numbers(from) || !Array.isArray(d) || d.length !== 2 || !numbers(d)) return BAD;
  if (!Array.isArray(fix) || fix.length % 2 || !numbers(fix)) return BAD;
  const out = from.map((v, i) => v + d[i % 2]);
  for (let i = 0; i < fix.length; i += 2) {
    if (!Number.isInteger(fix[i]) || fix[i] < 0 || fix[i] >= out.length) return BAD;
    out[fix[i]] = fix[i + 1];
  }
  return out;
}

/** `from` changed by `d` (a delta from `delta`, possibly read back from storage: anything); the parts it doesn't
 *  change are `from`'s own objects. BAD when it doesn't fit. */
export function applyDelta(from: unknown, d: unknown): unknown {
  if (d === null) return from;
  if (!isObj(d)) return BAD;
  if (d.k === 'v') return Object.hasOwn(d, 'v') ? d.v : BAD;
  if (d.k === 's') return moved(from, d.d, d.fix);
  if (!isObj(d.set)) return BAD;
  const set = d.set;
  if (d.k === 'o') {
    if (!isObj(from) || !strings(d.drop)) return BAD;
    const drop = new Set(d.drop);
    const out: Obj = {};
    // `from`'s keys in their order, then the new ones: the same order as the tree it was made from
    for (const key of [...Object.keys(from), ...Object.keys(set).filter(k => !Object.hasOwn(from, k))]) {
      if (drop.has(key)) continue;
      const v = Object.hasOwn(set, key) ? applyDelta(from[key], set[key]) : from[key];
      if (v === BAD) return BAD;
      out[key] = v;
    }
    return out;
  }
  if (d.k === 'l') {
    if (!Array.isArray(from) || !strings(d.order)) return BAD;
    const ids = idsOf(from);
    if (!ids) return BAD;
    const before = new Map(from.map((x, i) => [ids[i], x]));
    const out: unknown[] = [];
    for (const id of d.order) {
      const v = Object.hasOwn(set, id) ? applyDelta(before.get(id), set[id]) : before.has(id) ? before.get(id) : BAD;
      if (v === BAD) return BAD;
      out.push(v);
    }
    return out;
  }
  return BAD;
}
