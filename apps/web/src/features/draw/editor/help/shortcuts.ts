// The shortcuts the help lists, from what the editor does with a key: the tools' keys come from the registry (filtered
// by the profile), the others from this table, each one the key it names (`probe`: the event commandFor must answer;
// a test holds the list to it) and the profile's part it needs (`when`); Ctrl+S only when the host saves (`saves`).
import type { EditorProfile } from '@slopesque/draw';
import type { KeyLike } from '../keys';
import { keyName, type ToolDef } from '../tools/types';

export interface Shortcut {
  keys: string;
  label: string;
  /** The event the editor answers with a command (absent: a gesture, or a key another part reads). */
  probe?: Partial<KeyLike>;
  when?(p: EditorProfile): boolean;
  /** Listed only when the host saves on Ctrl+S (keys.ts savesWork). */
  saves?: true;
}

export interface ShortcutGroup {
  title: string;
  rows: readonly { keys: string; label: string }[];
}

const animated = (p: EditorProfile) => p.animation !== null;
const mixes = (p: EditorProfile) => p.mix.vector || p.mix.booleans || p.mix.raster;
const composes = (p: EditorProfile) => p.comp !== null && p.animation !== null;

export const SHORTCUTS: readonly { title: string; rows: readonly Shortcut[] }[] = [
  {
    title: 'Couleurs',
    rows: [
      { keys: 'X', label: 'Échanger la principale et la secondaire', probe: { key: 'x' } },
      { keys: 'D', label: 'Noir et blanc ; encore : les couleurs d’avant', probe: { key: 'd' } },
    ],
  },
  {
    title: 'Vue',
    rows: [
      { keys: 'Espace + glisser', label: 'Déplacer la vue' },
      { keys: 'Molette, pincement', label: 'Zoomer au pointeur' },
      { keys: '+ · −', label: 'Zoomer, dézoomer', probe: { key: '+' } },
      { keys: 'Ctrl+0 · Ctrl+1', label: 'Ajuster · 100 %', probe: { key: '0', ctrlKey: true } },
      {
        keys: 'Ctrl+’',
        label: 'Grille : aucune, invisible, visible',
        probe: { key: "'", ctrlKey: true },
        when: p => p.grid,
      },
      { keys: 'Ctrl (pendant un geste)', label: 'Sans aimantation', when: p => p.grid },
    ],
  },
  {
    title: 'Édition',
    rows: [
      { keys: 'Ctrl+Z · Ctrl+Maj+Z', label: 'Annuler · rétablir', probe: { key: 'z', ctrlKey: true } },
      { keys: 'Ctrl+S', label: 'Enregistrer tout de suite', saves: true },
      { keys: 'Ctrl+C · Ctrl+V', label: 'Copier, coller les calques choisis' },
      { keys: 'Ctrl+D · Suppr', label: 'Dupliquer · supprimer', probe: { key: 'Delete' } },
      { keys: 'Flèches (Maj : 10 px)', label: 'Déplacer d’un pixel', probe: { key: 'ArrowLeft' } },
      { keys: 'Échap', label: 'Ne plus rien choisir, quitter le geste', probe: { key: 'Escape' } },
      { keys: 'Ctrl+E', label: 'Mixer les calques choisis', probe: { key: 'e', ctrlKey: true }, when: mixes },
      { keys: 'F2', label: 'Renommer le calque', probe: { key: 'F2' } },
      { keys: 'Alt+↑ · Alt+↓', label: 'Monter, descendre le calque', probe: { key: 'ArrowUp', altKey: true } },
      { keys: 'Maj', label: 'Carré, cercle ; rotation par 15°' },
    ],
  },
  {
    title: 'Animation',
    rows: [
      { keys: 'Entrée', label: 'Lire, pause', probe: { key: 'Enter' }, when: animated },
      { keys: ', · .', label: 'Image d’avant, d’après', probe: { key: ',' }, when: animated },
      { keys: 'Début · Fin', label: 'Première, dernière image', probe: { key: 'Home' }, when: animated },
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
  { title: 'Aide', rows: [{ keys: '? · F1', label: 'Cette fenêtre', probe: { key: '?' }, when: p => p.help }] },
];

/** The groups of the shortcuts this profile and these tools have (`saves`: the host saves on Ctrl+S): the tools
 *  first (one row per key). */
export function shortcutGroups(
  profile: EditorProfile,
  tools: readonly ToolDef[],
  saves = false,
): readonly ShortcutGroup[] {
  const groups: ShortcutGroup[] = [
    { title: 'Outils', rows: tools.flatMap(t => t.keys.map(k => ({ keys: keyName(k), label: k.label }))) },
  ];
  for (const g of SHORTCUTS) {
    const rows = g.rows
      .filter(r => (r.when?.(profile) ?? true) && (saves || !r.saves))
      .map(({ keys, label }) => ({ keys, label }));
    if (rows.length) groups.push({ title: g.title, rows });
  }
  return groups.filter(g => g.rows.length);
}
