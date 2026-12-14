// @ts-check
// The toolbar icon and the shortcut (openspec: panel-persistence) open the game as a floating panel in the current tab
// (panel.js); where extensions can't run (chrome:// pages, the stores…), the classic popup instead. With « Rester
// ouvert sur toutes les pages » (slp-persist, and the permission to every site), every page loaded gets panel-auto.js.
// The icon's badge, the chat's messages while the panel is closed: unread.js. The sound of the sites framed by the panel
// (its scripts, the « Couper le son » command): media-scripts.js. The note on the icon while a panel is kept alive by
// its sound: kept-icon.js. Firefox keeps the extension's storage (Ma Petite Histoire's books) once asked: persist.js.
import { frameRulesCleanup } from './frame-rules.js';
import { keptIconListeners } from './kept-icon.js';
import { mediaScripts } from './media-scripts.js';
import { persistStorage } from './persist.js';
import { ALL_SITES as SITES, STORAGE_KEYS, TOGGLE_COMMAND } from '@slopesque/shared/panel-wire';
import { unreadBadgeListeners } from './unread.js';

/** @param {chrome.tabs.Tab | undefined} tab */
async function toggle(tab) {
  if (!tab?.id) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['panel.js'] });
  } catch {
    await chrome.action.setPopup({ tabId: tab.id, popup: 'app/index.html' }); // the next clicks on this page too
    try {
      await chrome.action.openPopup();
    } catch {
      chrome.windows.create({ url: 'app/index.html', type: 'popup', width: 800, height: 620 });
    }
  }
}

chrome.action.onClicked.addListener(toggle);
chrome.commands.onCommand.addListener(async command => {
  if (command !== TOGGLE_COMMAND) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await toggle(tab);
});

/** The option is on and the browser gave the permission to every site. */
async function persistent() {
  const { [STORAGE_KEYS.persist]: on } = await chrome.storage.local.get({ [STORAGE_KEYS.persist]: false });
  return on && (await chrome.permissions.contains({ origins: SITES }));
}

/** @param {number} tabId */
async function inject(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['panel-auto.js'] });
  } catch {
    /* a page extensions can't touch */
  }
}

chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status === 'loading') chrome.action.setPopup({ tabId, popup: '' }).catch(() => {}); // a page left for another one gets the panel again
  if (info.status === 'complete' && /^https?:/.test(tab.url ?? '') && (await persistent())) await inject(tabId);
});

// turned on: the tabs already open get it at once
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes[STORAGE_KEYS.persist]?.newValue || !(await persistent())) return;
  for (const t of await chrome.tabs.query({ url: SITES })) if (t.id) await inject(t.id);
});

unreadBadgeListeners();
frameRulesCleanup();
mediaScripts();
keptIconListeners();
void persistStorage();
