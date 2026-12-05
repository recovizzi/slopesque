// Reading a document of an older version (openspec add-draw-motion, design.md § 2): a v1 document becomes a v2 one —
// `v: 2`, and `motion: null` on each layer and each stamp's element that has none —, nothing else changes. Pure,
// idempotent (a v2 document, or anything else, is given back as it is) and with structural sharing, memoised by
// object: a v1 layer read twice gives the same v2 layer, a layer that already has its `motion` is kept as it is (an
// undo step kept in v1 applied to a v2 document brings v1 layers among v2 ones: kept-history.ts). It reads JSON, never
// throws, and checks nothing: `parseDocument` validates what it gives.

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The document version this model writes. */
export const DOCUMENT_VERSION = 2;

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

const upgradeLayer = (x: unknown): unknown =>
  isObj(x) && !Object.hasOwn(x, 'motion') ? memo(x, l => ({ ...l, motion: null })) : x;

/** A list of layers, the same list when none changes. */
function upgradeLayers(list: unknown): unknown {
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

/** A stored document in the current version (see the head comment); what is not a v1 document is given back. */
export function upgradeDocument(json: unknown): unknown {
  if (!isObj(json) || json.v !== 1) return json;
  return memo(json, d => ({
    ...d,
    v: DOCUMENT_VERSION,
    layers: upgradeLayers(d.layers),
    stamps: upgradeStamps(d.stamps),
  }));
}
