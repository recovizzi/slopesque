// @ts-check
// Injected by background.js in every page loaded while « Rester ouvert sur toutes les pages » is on: the panel opens
// where it was open, and opens or closes everywhere at once (slp-open). Injected again on each load: done once per page.
import { STORAGE_KEYS } from '@slopesque/shared/panel-wire';
import { panel } from './panel-core.js';

if (!globalThis.__slpAuto) {
  globalThis.__slpAuto = true;
  const p = panel();
  chrome.storage.local.get({ [STORAGE_KEYS.open]: false }, ({ [STORAGE_KEYS.open]: open }) => {
    if (open) p.open();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !(STORAGE_KEYS.open in changes)) return;
    if (changes[STORAGE_KEYS.open].newValue) p.open();
    else p.close();
  });
}
