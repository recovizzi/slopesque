// The style of an SVG's elements, as far as Dessin reads it (openspec add-draw-app, « Importer, coller, déposer »): the
// painting and text properties from, weakest first, the presentation attributes (`fill="red"`), the file's own stylesheet
// (`<style>`: the simple selectors — a tag, `.class`, `#id`, `tag.class`, in lists —, by specificity then order; what
// an editor's export writes) and the `style` attribute; then inherited down the tree (`opacity` multiplied instead).
// Nothing else of CSS: no @-rule, no combinator, no pseudo-class.

/** The properties read (every one inherits but `opacity` and `display`). */
const PROPERTIES = [
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linejoin',
  'stroke-linecap',
  'opacity',
  'color',
  'display',
  'visibility',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
] as const;
export type StyleProperty = (typeof PROPERTIES)[number];
export type Style = Partial<Record<StyleProperty, string>>;

const KNOWN = new Set<string>(PROPERTIES);
const known = (name: string): name is StyleProperty => KNOWN.has(name);

interface Rule {
  tag: string | null;
  classes: string[];
  id: string | null;
  specificity: number;
  order: number;
  style: Style;
}

/** `fill: red; stroke-width: 2` as a style (unknown properties left out, `!important` ignored). */
export function declarations(text: string): Style {
  const out: Style = {};
  for (const part of text.split(';')) {
    const at = part.indexOf(':');
    if (at < 0) continue;
    const name = part.slice(0, at).trim().toLowerCase(),
      value = part
        .slice(at + 1)
        .replace(/!important/i, '')
        .trim();
    if (known(name) && value) out[name] = value;
  }
  return out;
}

/** A simple selector (`rect`, `.a`, `#logo`, `path.st0`), or null when it is more than that. */
function selector(s: string): Omit<Rule, 'order' | 'style'> | null {
  const m = /^([a-zA-Z][\w-]*|\*)?((?:[.#][\w-]+)*)$/.exec(s.trim());
  if (!m || (!m[1] && !m[2])) return null;
  const classes = [...m[2]!.matchAll(/\.([\w-]+)/g)].map(c => c[1]!);
  const ids = [...m[2]!.matchAll(/#([\w-]+)/g)].map(c => c[1]!);
  if (ids.length > 1) return null;
  const tag = m[1] && m[1] !== '*' ? m[1] : null;
  return {
    tag,
    classes,
    id: ids[0] ?? null,
    specificity: (ids.length ? 100 : 0) + 10 * classes.length + (tag ? 1 : 0),
  };
}

/** The rules of the file's stylesheets, in their order. */
export function stylesheet(texts: readonly string[]): Rule[] {
  const rules: Rule[] = [];
  for (const raw of texts) {
    // comments, CDATA markers, then the @-rules (with their blocks) left out
    let css = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!\[CDATA\[|\]\]>/g, '');
    css = css.replace(/@[^{;]*;/g, '').replace(/@[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const style = declarations(m[2]!);
      for (const s of m[1]!.split(',')) {
        const sel = selector(s);
        if (sel) rules.push({ ...sel, order: rules.length, style });
      }
    }
  }
  return rules.sort((a, b) => a.specificity - b.specificity || a.order - b.order);
}

const matches = (r: Rule, el: Element) =>
  (!r.tag || r.tag === el.localName) &&
  (!r.id || r.id === el.getAttribute('id')) &&
  r.classes.every(c => (el.getAttribute('class') ?? '').split(/\s+/).includes(c));

/** The element's own style: its attributes, the stylesheet's rules, its `style` attribute. */
export function ownStyle(el: Element, rules: readonly Rule[]): Style {
  const out: Style = {};
  for (const p of PROPERTIES) {
    const v = el.getAttribute(p);
    if (v !== null && v.trim()) out[p] = v.trim();
  }
  for (const r of rules) if (matches(r, el)) Object.assign(out, r.style);
  return Object.assign(out, declarations(el.getAttribute('style') ?? ''));
}

/** The style an element gets from its parent's (`inherit` taken from it; `opacity` and `display` not inherited). */
export function cascade(parent: Style, own: Style): Style {
  const out: Style = { ...parent, opacity: undefined, display: undefined };
  for (const [k, v] of Object.entries(own) as [StyleProperty, string][]) out[k] = v === 'inherit' ? parent[k] : v;
  return out;
}
