// @ts-check
// Injected by the icon or the shortcut (background.js): opens or closes the panel on this page. The state is shared
// (slp-open): with « Rester ouvert sur toutes les pages », every page follows it (panel-auto.js).
import { STORAGE_KEYS } from '@slopesque/shared/panel-wire';
import { panel } from './panel-core.js';

const p = panel();
p.toggle();
chrome.storage.local.set({ [STORAGE_KEYS.open]: p.isOpen() });
