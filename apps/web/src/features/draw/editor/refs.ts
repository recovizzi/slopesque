// A number per object (the same object, the same number): a key of what is made of those objects (a band's layers, a
// composition's content, the rest's parts), so that equal keys mean the same pictures.
const refs = new WeakMap<object, number>();
let last = 0;

export function objectRef(o: object): number {
  let n = refs.get(o);
  if (n === undefined) refs.set(o, (n = ++last));
  return n;
}
