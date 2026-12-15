// The editor's keys, once (spec « Raccourcis seulement avec le focus »): a table of the rows the help lists, each with
// the key bindings that do it — the help reads the rows, `bindFor` the bindings, so a key is written in one place. A
// row without a binding is a gesture, or a key another part reads (the focused layers' and the strip's own keys). The
// tools' keys come from their registry (tools/registry.ts), not from here. `commandFor` (keys.ts) says what a key does;
// commands.ts does it.
import type { EditorProfile, ToolId } from '@slopesque/draw';
import type { FrameCommand } from './anim/actions';
import type { LayerCommand } from './layers/actions';

export type Command =
  | { kind: 'undo' | 'redo' | 'duplicate' | 'delete' | 'deselect' | 'fit' | 'actual' | 'grid' | 'help' }
  | { kind: 'swap' | 'blackWhite' }
  | { kind: 'zoom'; factor: number }
  | { kind: 'nudge'; dx: number; dy: number }
  | { kind: 'tool'; tool: ToolId; options: object | undefined }
  | { kind: 'layers'; command: LayerCommand }
  | { kind: 'frames'; command: FrameCommand };

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** Which modifiers a binding is under: Ctrl or Cmd (no Alt), Alt alone, or neither (Maj is `Bind.shift`'s). A key
 *  under another set of modifiers than its own does nothing: it never falls to a plainer binding. */
type Mods = 'mod' | 'alt' | 'plain';

export interface Bind {
  mods: Mods;
  /** The keys (a single character in lower case, or a key's name). */
  keys: readonly string[];
  /** Maj required (true) or refused (false); absent: either. */
  shift?: boolean;
  command: Command | ((e: KeyLike, key: string) => Command);
}

/** A row's words: fixed, or said from the profile (the arrows' step in its unit). */
export type Words = string | ((p: EditorProfile) => string);

export interface KeyRow {
  keys: Words;
  label: Words;
  /** What the editor does with this row's keys (absent: a gesture, or a key another part reads). */
  binds?: readonly Bind[];
  when?(p: EditorProfile): boolean;
  /** Listed only when the host saves on Ctrl+S (keys.ts savesWork). */
  saves?: true;
}

/** Maj + arrow: this many steps (an arrow: one); the profile's `nudge` says what they are (commands.ts). */
export const NUDGE_FAR = 10;
const ZOOM_KEY = 1.25;

const bind = (mods: Mods, keys: string | readonly string[], command: Bind['command'], shift?: boolean): Bind => ({
  mods,
  keys: typeof keys === 'string' ? [keys] : keys,
  command,
  ...(shift === undefined ? {} : { shift }),
});
const plain = (keys: string | readonly string[], command: Bind['command'], shift?: boolean) =>
  bind('plain', keys, command, shift);
const mod = (keys: string | readonly string[], command: Bind['command']) => bind('mod', keys, command);

const animated = (p: EditorProfile) => p.animation !== null;
const mixes = (p: EditorProfile) => p.mix.vector || p.mix.booleans || p.mix.raster;
const composes = (p: EditorProfile) => p.comp !== null && p.animation !== null;

const nudge = (e: KeyLike, k: string): Command => {
  const n = e.shiftKey ? NUDGE_FAR : 1;
  const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k] ?? [0, 0];
  return { kind: 'nudge', dx: dx! * n, dy: dy! * n };
};
const frames = (command: FrameCommand): Command => ({ kind: 'frames', command });

const UNIT_WORDS = { px: { short: 'px', one: 'un pixel' }, mm: { short: 'mm', one: 'un millimètre' } } as const;
/** The arrows' move in the profile's unit: one press (`far`: with Maj), as the help writes it. */
const nudgeWords = (p: EditorProfile, far: boolean) => {
  const { unit } = p.nudge;
  const n = (far ? p.nudge.far : p.nudge.step) / unit.px;
  return { n, text: `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ${UNIT_WORDS[unit.name].short}` };
};
/** The arrows' move in a sentence of the help: « d’un pixel (Maj : de 10 px) », « d’un millimètre (Maj : de 10 mm) ». */
export const nudgeMove = (p: EditorProfile) =>
  `${nudgeLabel(p).replace(/^Déplacer /, '')} (Maj : de ${nudgeWords(p, true).text})`;
const nudgeKeys = (p: EditorProfile) => `Flèches (Maj : ${nudgeWords(p, true).text})`;
const nudgeLabel = (p: EditorProfile) => {
  const step = nudgeWords(p, false);
  return Math.abs(step.n - 1) < 0.05 ? `Déplacer d’${UNIT_WORDS[p.nudge.unit.name].one}` : `Déplacer de ${step.text}`;
};

export const KEYMAP: readonly { title: string; rows: readonly KeyRow[] }[] = [
  {
    title: 'Couleurs',
    rows: [
      { keys: 'X', label: 'Échanger la principale et la secondaire', binds: [plain('x', { kind: 'swap' }, false)] },
      {
        keys: 'D',
        label: 'Noir et blanc ; encore : les couleurs d’avant',
        binds: [plain('d', { kind: 'blackWhite' }, false)],
      },
    ],
  },
  {
    title: 'Vue',
    rows: [
      { keys: 'Espace + glisser', label: 'Déplacer la vue' },
      { keys: 'Molette, pincement', label: 'Zoomer au pointeur' },
      {
        keys: '+ · −',
        label: 'Zoomer, dézoomer',
        binds: [
          plain(['+', '='], { kind: 'zoom', factor: ZOOM_KEY }),
          plain('-', { kind: 'zoom', factor: 1 / ZOOM_KEY }),
        ],
      },
      {
        keys: 'Ctrl+0 · Ctrl+1',
        label: 'Ajuster · 100 %',
        binds: [mod('0', { kind: 'fit' }), mod('1', { kind: 'actual' })],
      },
      {
        keys: 'Ctrl+’',
        label: 'Grille : aucune, invisible, visible',
        binds: [mod("'", { kind: 'grid' })],
        when: p => p.grid,
      },
      { keys: 'Ctrl (pendant un geste)', label: 'Sans aimantation', when: p => p.grid },
    ],
  },
  {
    title: 'Édition',
    rows: [
      {
        keys: 'Ctrl+Z · Ctrl+Maj+Z',
        label: 'Annuler · rétablir',
        binds: [mod('z', e => ({ kind: e.shiftKey ? 'redo' : 'undo' })), mod('y', { kind: 'redo' })],
      },
      { keys: 'Ctrl+S', label: 'Enregistrer tout de suite', saves: true },
      { keys: 'Ctrl+C · Ctrl+V', label: 'Copier, coller les calques choisis' },
      {
        keys: 'Ctrl+D · Suppr',
        label: 'Dupliquer · supprimer',
        binds: [mod('d', { kind: 'duplicate' }), plain(['Delete', 'Backspace'], { kind: 'delete' })],
      },
      {
        keys: nudgeKeys,
        label: nudgeLabel,
        binds: [plain(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], nudge)],
      },
      {
        keys: 'Échap',
        label: 'Ne plus rien choisir, quitter le geste',
        binds: [plain('Escape', { kind: 'deselect' })],
      },
      {
        keys: 'Ctrl+E',
        label: 'Mixer les calques choisis',
        binds: [mod('e', { kind: 'layers', command: 'mix' })],
        when: mixes,
      },
      { keys: 'F2', label: 'Renommer le calque', binds: [plain('F2', { kind: 'layers', command: 'rename' })] },
      {
        keys: 'Alt+↑ · Alt+↓',
        label: 'Monter, descendre le calque',
        binds: [
          bind('alt', 'ArrowUp', { kind: 'layers', command: 'raise' }),
          bind('alt', 'ArrowDown', { kind: 'layers', command: 'lower' }),
        ],
      },
      { keys: 'Maj', label: 'Carré, cercle ; rotation par 15°' },
    ],
  },
  {
    title: 'Animation',
    rows: [
      { keys: 'Entrée', label: 'Lire, pause', binds: [plain('Enter', frames('play'))], when: animated },
      {
        keys: ', · .',
        label: 'Image d’avant, d’après',
        binds: [plain(',', frames('prev')), plain('.', frames('next'))],
        when: animated,
      },
      {
        keys: 'Début · Fin',
        label: 'Première, dernière image',
        binds: [plain('Home', frames('first')), plain('End', frames('last'))],
        when: animated,
      },
      { keys: 'Maj + clic', label: 'Une plage d’images sur la frise', when: animated },
      { keys: '← · → (frise au focus)', label: 'Image d’avant, d’après ; Début · Fin : les bouts', when: animated },
      { keys: 'Maj+← · Maj+→ (frise au focus)', label: 'Étendre la sélection de la frise', when: animated },
    ],
  },
  {
    title: 'Composition',
    rows: [
      { keys: 'Échap', label: 'Remonter d’un niveau (rien de choisi ni d’ouvert)', when: composes },
      { keys: 'Double-clic', label: 'Ouvrir une composition (toile ou ligne)', when: composes },
    ],
  },
  {
    title: 'Aide',
    rows: [
      { keys: '? · F1', label: 'Cette fenêtre', binds: [plain(['?', 'F1'], { kind: 'help' })], when: p => p.help },
    ],
  },
];

const BINDINGS: readonly Bind[] = KEYMAP.flatMap(g => g.rows.flatMap(r => r.binds ?? []));

/** The binding of a key: the one under the event's modifiers that names it (null: none). */
export function bindFor(e: KeyLike): Command | null {
  const ctrl = e.ctrlKey || e.metaKey;
  const mods: Mods | null = ctrl ? (e.altKey ? null : 'mod') : e.altKey ? 'alt' : 'plain';
  if (!mods) return null;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const found = BINDINGS.find(b => b.mods === mods && b.keys.includes(k) && (b.shift ?? e.shiftKey) === e.shiftKey);
  return found ? (typeof found.command === 'function' ? found.command(e, k) : found.command) : null;
}
