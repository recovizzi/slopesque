// Reading a document of an older version (openspec add-draw-motion, design.md § 2; add-book-app, design.md § 3): a v1
// or v2 document becomes a v3 one — `v: 3`, `motion: null` (v1) and `pin: null` (v1, v2) on each layer that has
// none, in the whole tree (a composition's layers) and on each stamp's element —, and a text (a layer, an evolution's
// step) written before text boxes, of any version, gets `box: null` for its `boxWidth` (never set: a point text, as it
// showed); nothing else changes. Pure, idempotent (a current document, or anything else, is given back as it is) and
// with structural sharing, memoised by object: an old layer read twice gives the same new layer, a layer that already
// has its fields is kept as it is (an undo step kept in an older version applied to a newer document brings old
// layers among new ones: kept-history.ts, `upgradeLayers`). It reads JSON, never throws, and checks nothing:
// `parseDocument` validates what it gives.
import { DOCUMENT_VERSION } from './schema/parts.js';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

const upgraded = new WeakMap<object, unknown>();

/** `x` once, through `f`, remembered (its result too: upgrading it again gives it back). */
function memo(x: Obj, f: (x: Obj) => unknown): unknown {
  const m = upgraded.get(x);
  if (m !== undefined) return m;
  const out = f(x);
  upgraded.set(x, out);
  if (isObj(out)) upgraded.set(out, out);
  return out;
}

/** The fields a layer of an older version lacks, with their neutral value. */
const ADDED = { motion: null, pin: null } as const;

/** A text's fields (a layer's, a step's pose) as text boxes write them: `boxWidth` gone, `box` null. */
function textBox(x: Obj): Obj {
  if (x.kind !== 'text' || Object.hasOwn(x, 'box')) return x;
  const out: Obj = { ...x, box: null };
  delete out.boxWidth;
  return out;
}

/** An evolution with its texts' poses as text boxes write them (the same object when none changes). */
function upgradeMotion(m: unknown): unknown {
  if (!isObj(m) || !Array.isArray(m.keys)) return m;
  const keys = m.keys.map(k =>
    isObj(k) && isObj(k.pose) && textBox(k.pose) !== k.pose ? { ...k, pose: textBox(k.pose) } : k,
  );
  return keys.some((k, i) => k !== (m.keys as unknown[])[i]) ? { ...m, keys } : m;
}

/** A layer with the fields it lacks, a composition's layers too (the same layer when it lacks none). */
function upgradeLayer(x: unknown): unknown {
  if (!isObj(x)) return x;
  const layers = x.kind === 'comp' ? upgradeList(x.layers) : x.layers;
  const motion = upgradeMotion(x.motion);
  const lacks = Object.keys(ADDED).some(k => !Object.hasOwn(x, k)) || textBox(x) !== x;
  if (!lacks && layers === x.layers && motion === x.motion) return x;
  return memo(x, l => ({
    ...ADDED,
    ...textBox(l),
    ...(layers === l.layers ? {} : { layers }),
    ...(motion === l.motion ? {} : { motion }),
  }));
}

/** A list of layers, the same list when none changes. */
function upgradeList(list: unknown): unknown {
  if (!Array.isArray(list)) return list;
  const out = list.map(upgradeLayer);
  return out.some((l, i) => l !== list[i]) ? out : list;
}

function upgradeStamps(stamps: unknown): unknown {
  if (!isObj(stamps)) return stamps;
  let changed = false;
  const out: Obj = {};
  for (const [id, s] of Object.entries(stamps)) {
    const element = isObj(s) ? upgradeLayer(s.element) : undefined;
    out[id] = isObj(s) && element !== s.element ? { ...s, element } : s;
    if (out[id] !== s) changed = true;
  }
  return changed ? out : stamps;
}

/** A document's layers and stamps' elements with the fields they lack (the same object when none lacks one). */
function withFields(d: Obj): Obj {
  const layers = upgradeList(d.layers);
  const stamps = upgradeStamps(d.stamps);
  return layers === d.layers && stamps === d.stamps ? d : { ...d, layers, stamps };
}

/** The document's layers and stamps' elements with the fields they lack, whatever its `v` says (the same object when
 *  none lacks one): what an older undo step brings back into a newer document (kept-history.ts). */
export const upgradeLayers = (json: unknown): unknown => (isObj(json) ? withFields(json) : json);

/** A stored document in the current version (see the head comment); what is not a v1, v2 or v3 document is given
 *  back. */
export function upgradeDocument(json: unknown): unknown {
  if (!isObj(json) || (json.v !== 1 && json.v !== 2 && json.v !== DOCUMENT_VERSION)) return json;
  if (json.v === DOCUMENT_VERSION) return withFields(json);
  return memo(json, d => ({ ...withFields(d), v: DOCUMENT_VERSION }));
}
