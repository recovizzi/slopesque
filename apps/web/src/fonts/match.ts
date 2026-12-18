// The font of Dessin that an imported text asks for (an SVG's `font-family`, spec « Importer, coller, déposer »): the
// first family of its list that is one of ours by name (« Lora », « 'Patrick Hand' »), else the one the first generic
// or well-known family stands for — sans-serif and system-ui → Inter, serif → Lora, monospace → JetBrains Mono,
// cursive and fantasy → Caveat; Arial, Helvetica, Times, Georgia, Courier and their kind too —; Inter for anything else.
import type { FontKey } from '@slopesque/draw';
import { FONTS } from './families';

const SIMILAR: Readonly<Record<string, FontKey>> = {
  'sans-serif': 'inter',
  'system-ui': 'inter',
  arial: 'inter',
  helvetica: 'inter',
  verdana: 'inter',
  tahoma: 'inter',
  roboto: 'inter',
  serif: 'lora',
  'times new roman': 'lora',
  times: 'lora',
  georgia: 'lora',
  garamond: 'lora',
  monospace: 'mono',
  'courier new': 'mono',
  courier: 'mono',
  consolas: 'mono',
  menlo: 'mono',
  cursive: 'caveat',
  fantasy: 'caveat',
  'comic sans ms': 'caveat',
};

/** The families of a CSS `font-family` list, lower-cased, quotes taken off. */
const families = (css: string) =>
  css
    .split(',')
    .map(f =>
      f
        .trim()
        .replace(/^(['"])(.*)\1$/, '$2')
        .trim()
        .toLowerCase(),
    )
    .filter(Boolean);

/** The font of Dessin for a CSS `font-family` value (Inter when nothing in it is known). */
export function matchFont(css: string | undefined): FontKey {
  const list = families(css ?? '');
  const own = (f: string) => FONTS.find(x => x.family.toLowerCase() === f || x.label.toLowerCase() === f)?.key;
  for (const f of list) {
    const key = own(f);
    if (key) return key;
  }
  for (const f of list) {
    const key = SIMILAR[f];
    if (key) return key;
  }
  return 'inter';
}
