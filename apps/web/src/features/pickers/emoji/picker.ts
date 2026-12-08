// The emoji picker of the panel: emoji-picker-element (a web component, patched in patches/) — the whole Unicode list
// grouped by category like the system pickers, French names and search, the frequently used ones, the room's custom
// emoji in « Personnalisé ». One element for the whole panel, made on first use and kept (its database, its frequent
// emoji): the window that shows it (<EmojiPicker>, EmojiPicker.tsx) takes it in. One window at a time: a new one
// closes the one before.
import type { Picker } from 'emoji-picker-element';
import fr from 'emoji-picker-element/i18n/fr';
import dataSource from '../../../emoji-fr.json?url';
import type { CustomEmoji } from '../../../lib/emoji';

export interface PickerOpening {
  onPick: (e: string) => void;
  /** Several emoji in a row (the field): a pick doesn't close it. */
  keepOpen?: boolean;
  /** To close its window: after a pick (unless `keepOpen`), or another window opened. */
  onClose: () => void;
}

let loading: Promise<Picker> | null = null,
  picker: Picker | null = null,
  current: PickerOpening | null = null;
let custom: CustomEmoji[] = [],
  customKey = '',
  dark = false;

/** The element, made on first use. */
export function loadPicker() {
  loading ??= import('emoji-picker-element')
    .then(({ Picker }) => {
      const p = new Picker({ locale: 'fr', dataSource, i18n: fr });
      p.addEventListener('emoji-click', e => {
        const o = current,
          d = e.detail;
        o?.onPick(d.unicode ?? `:${d.name}:`);
        if (o && !o.keepOpen) o.onClose();
      });
      picker = p;
      applyCustom();
      applyTheme();
      return p;
    })
    .catch((e: unknown) => {
      loading = null;
      throw e;
    });
  return loading;
}

/** `o`'s window shows the picker; the one before closes. */
export function claimPicker(o: PickerOpening) {
  const before = current;
  current = o;
  if (before && before !== o) before.onClose();
}

/** `o`'s window is gone. */
export function releasePicker(o: PickerOpening) {
  if (current === o) current = null;
}

/** A window shows the picker (its Escape comes first). */
export const pickerOpen = () => current !== null;

/** The room's custom emoji, in « Personnalisé ». */
export function setPickerCustom(list: CustomEmoji[]) {
  const key = list.map(c => `${c.name} ${c.url}`).join(',');
  if (key === customKey) return;
  customKey = key;
  custom = list;
  applyCustom();
}
function applyCustom() {
  if (picker) picker.customEmoji = custom.map(c => ({ name: c.name, shortcodes: [c.name], url: c.url }));
}

/** The theme of the panel (its colours: features/pickers/emoji.css). */
export function setPickerTheme(isDark: boolean) {
  dark = isDark;
  applyTheme();
}
function applyTheme() {
  picker?.classList.toggle('dark', dark);
  picker?.classList.toggle('light', !dark);
}
