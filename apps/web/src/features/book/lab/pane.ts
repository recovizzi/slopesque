// The lab's live settings (F-104): every number and colour of the render preset in a Tweakpane, one folder per group,
// on a copy of the preset; each change gives the engine a new preset (the book's dimensions need a new book).
import { Pane, type FolderApi } from 'tweakpane';
import type { RenderPreset } from '@slopesque/book';

/** The choices of the preset's words (everything else is a number, a boolean or a pair). */
const OPTIONS: Readonly<Record<string, readonly string[]>> = {
  toneMapping: ['None', 'Linear', 'Reinhard', 'Cineon', 'ACESFilmic', 'AgX', 'Neutral'],
  autoGrab: ['edge', 'corner'],
  default: ['low', 'medium', 'high'],
  mobileDefault: ['low', 'medium', 'high'],
  panelDefault: ['low', 'medium', 'high'],
};

/** The preset groups that get a folder, in this order (the curl one open). */
const ORDER = [
  'curl',
  'materials',
  'softCover',
  'staples',
  'perfectBound',
  'lights',
  'post',
  'camera',
  'intro',
  'backgrounds',
  'rotation',
  'book',
  'quality',
];

/** A colour of the preset (`#rrggbb`): Tweakpane's colour picker. */
const isColour = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

/** A number's slider: units 0…1, degrees, milliseconds; free otherwise. */
function range(key: string, value: number): { min?: number; max?: number; step?: number } {
  if (/Deg$/.test(key)) return { min: -90, max: 90, step: 1 };
  if (/Ms$/.test(key) || key === 'durationMs') return { min: 0, max: Math.max(5000, value * 2), step: 10 };
  if (Number.isInteger(value) && value >= 1) return { min: 0, max: Math.max(10, value * 4), step: 1 };
  if (value >= 0 && value <= 1) return { min: 0, max: 1, step: 0.005 };
  return { step: 0.01 };
}

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && !Array.isArray(v);

/** An element of a pair, bound through an accessor (Tweakpane binds a property of an object). */
function cell(list: unknown[], i: number): { v: number } {
  return {
    get v() {
      return Number(list[i]);
    },
    set v(x: number) {
      list[i] = Math.round(x);
    },
  };
}

function bind(folder: FolderApi, obj: Node, onChange: () => void): void {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'number') folder.addBinding(obj, key, range(key, value)).on('change', onChange);
    else if (typeof value === 'boolean' || isColour(value)) folder.addBinding(obj, key).on('change', onChange);
    else if (typeof value === 'string' && OPTIONS[key])
      folder
        .addBinding(obj, key, { options: Object.fromEntries(OPTIONS[key].map(o => [o, o])) })
        .on('change', onChange);
    else if (Array.isArray(value))
      value.forEach((_, i) =>
        folder.addBinding(cell(value, i), 'v', { label: `${key}[${i}]`, step: 1 }).on('change', onChange),
      );
    else if (isNode(value)) bind(folder.addFolder({ title: key, expanded: false }), value, onChange);
  }
}

export interface PresetPane {
  /** The preset as set now (a copy). */
  current(): RenderPreset;
  /** Back to a preset (the default, a file). */
  reset(p: RenderPreset): void;
  dispose(): void;
}

export function mountPane(
  container: HTMLElement,
  initial: RenderPreset,
  changed: (p: RenderPreset, group: string) => void,
): PresetPane {
  let preset: RenderPreset = structuredClone(initial);
  let pane: Pane | null = null;
  const build = () => {
    pane?.dispose();
    pane = new Pane({ container, title: 'Préréglage' });
    const groups: Node = preset;
    for (const group of ORDER) {
      const value = groups[group];
      if (!isNode(value)) continue;
      const folder = pane.addFolder({ title: group, expanded: group === 'curl' });
      bind(folder, value, () => changed(structuredClone(preset), group));
    }
  };
  build();
  return {
    current: () => structuredClone(preset),
    reset(p) {
      preset = structuredClone(p);
      build();
      changed(structuredClone(preset), '*');
    },
    dispose: () => pane?.dispose(),
  };
}
