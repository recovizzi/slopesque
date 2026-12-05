// A number per object, in the order they are first seen: keys that say « the same objects » (the memos of `layerAt`
// and of the recipes give the same object for the same picture) — how a baked mix groups its frames.

/** A fresh numbering of objects. */
export function objectRefs(): (o: object) => number {
  const refs = new WeakMap<object, number>();
  let count = 0;
  return o => {
    let n = refs.get(o);
    if (n === undefined) refs.set(o, (n = count++));
    return n;
  };
}
