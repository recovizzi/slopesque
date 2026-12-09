// The shape of what a component renders, read from the DOM and compared by value: its element, its classes (a set, in
// any order), its other attributes and its children, text included. A test says what it expects of the markup without
// pinning how the serializer wrote it (attribute order, `readOnly=""` against `readonly`, `style="--c:red"` spaced or not).
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';

export type Outline =
  string | { tag: string; classes?: string[]; attrs?: Record<string, string>; children?: Outline[] };

const style = (v: string) => v.replace(/:\s+/g, ':').replace(/;\s*/g, ';').replace(/;$/, '');

/** Adjacent text nodes are one text, as the markup reads. */
function merged(list: Outline[]): Outline[] {
  const out: Outline[] = [];
  for (const o of list) {
    const last = out.at(-1);
    if (typeof o === 'string' && typeof last === 'string') out[out.length - 1] = last + o;
    else out.push(o);
  }
  return out;
}

function outlineOf(node: ChildNode): Outline {
  if (!(node instanceof Element)) return node.textContent ?? '';
  const attrs: Record<string, string> = {};
  for (const { name, value } of node.attributes)
    if (name !== 'class') attrs[name.toLowerCase()] = name === 'style' ? style(value) : value;
  const classes = [...node.classList].sort();
  const children = merged([...node.childNodes].map(outlineOf));
  return {
    tag: node.tagName.toLowerCase(),
    ...(classes.length && { classes }),
    ...(Object.keys(attrs).length && { attrs }),
    ...(children.length && { children }),
  };
}

/** What `ui` renders at its root: one element's outline. */
export function outline(ui: ReactElement): Outline {
  const [first, ...more] = outlineAll(ui);
  if (first === undefined || more.length) throw new Error(`outline: ${more.length + (first ? 1 : 0)} roots, not one`);
  return first;
}

/** What `ui` renders, when it is several siblings (or none). */
export function outlineAll(ui: ReactElement): Outline[] {
  const { container } = render(ui);
  return merged([...container.childNodes].map(outlineOf));
}

/** What a piece of markup written by hand is, as the DOM reads it. */
export function outlineHtml(markup: string): Outline[] {
  const box = document.createElement('div');
  box.innerHTML = markup;
  return merged([...box.childNodes].map(outlineOf));
}
