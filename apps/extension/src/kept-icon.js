// @ts-check
// The note on the icon (openspec keep-panel-alive, « Note de musique sur l'icône »): while a tab's panel is hidden and
// kept alive by its sound, that tab's toolbar icon carries a music note in its top-left corner, and its tooltip says
// so; the unread badge keeps its own corner (bottom right, unread.js). The panel (panel-core.js) tells, over the
// extension's messaging (its tab is the sender's), when it is kept and when it is not any more (shown again,
// unloaded). Drawn here from the icon itself, at 16 and 32 px (action.setIcon with imageData, per tab: no permission);
// put back from the manifest's own icon and title. A tab that changes page loses its panel, and the browser puts its
// per-tab icon back by itself. Whatever fails: the icon as it was, nothing logged.
import { PANEL_STATE, isPanelState } from '@slopesque/shared/panel-wire';

/** The mark's colours: a toolbar follows no theme, and a service worker reads no CSS — the tokens of
 *  apps/web/src/design/tokens/tokens.css, named. */
const INK = '#1c1b19', // --ink
  WHITE = '#ffffff'; // --on-color
const SIZES = /** @type {const} */ ([16, 32]);

/** @type {Promise<Record<number, ImageData>> | null} */
let drawn = null;
let queue = Promise.resolve();

/** The icon at `size` with the note: a disc of ink in the top-left corner, a white eighth note in it, cut out of the icon
 *  by a thin transparent ring. @param {number} size */
async function draw(size) {
  const action = chrome.runtime.getManifest().action;
  const icons = /** @type {Record<string, string>} */ (action?.default_icon ?? {});
  const blob = await (await fetch(chrome.runtime.getURL(icons[size] ?? icons[16] ?? 'icons/16.png'))).blob();
  const image = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(size, size),
    g = /** @type {OffscreenCanvasRenderingContext2D} */ (canvas.getContext('2d'));
  g.drawImage(image, 0, 0, size, size);
  const k = size / 16,
    r = 4.5 * k,
    c = r; // the disc's centre: the corner's
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  g.arc(c, c, r + k, 0, 2 * Math.PI);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = INK;
  g.beginPath();
  g.arc(c, c, r, 0, 2 * Math.PI);
  g.fill();
  // the note: its head low left, its stem up the right side, its flag
  g.fillStyle = WHITE;
  g.beginPath();
  g.ellipse(c - 0.9 * k, c + 1.6 * k, 1.5 * k, 1.15 * k, -0.35, 0, 2 * Math.PI);
  g.fill();
  g.fillRect(c + 0.25 * k, c - 2.6 * k, 0.9 * k, 4.2 * k);
  g.beginPath();
  g.moveTo(c + 1.15 * k, c - 2.6 * k);
  g.quadraticCurveTo(c + 2.9 * k, c - 1.6 * k, c + 2.3 * k, c + 0.2 * k);
  g.quadraticCurveTo(c + 2.4 * k, c - 1.1 * k, c + 1.15 * k, c - 1.3 * k);
  g.fill();
  return g.getImageData(0, 0, size, size);
}

/** @param {number} tabId @param {boolean} kept */
async function mark(tabId, kept) {
  const action = chrome.runtime.getManifest().action;
  const name = action?.default_title ?? 'Slopesque';
  if (!kept) {
    await chrome.action.setIcon({ tabId, path: /** @type {Record<string, string>} */ (action?.default_icon) });
    await chrome.action.setTitle({ tabId, title: name });
    return;
  }
  drawn ??= Promise.all(SIZES.map(draw)).then(all => Object.fromEntries(SIZES.map((s, i) => [s, all[i]])));
  const imageData = await drawn.catch(e => {
    drawn = null; // tried again next time
    throw e;
  });
  await chrome.action.setIcon({ tabId, imageData: /** @type {Record<string, ImageData>} */ (imageData) });
  await chrome.action.setTitle({ tabId, title: `${name} — le son continue, panneau caché` });
}

/** Registered at the service worker's start. */
export function keptIconListeners() {
  chrome.runtime.onMessage.addListener((message, sender) => {
    const tabId = sender.tab?.id;
    // a content script's (a tab is its sender), from this extension
    if (!isPanelState(message) || message.type !== PANEL_STATE || sender.id !== chrome.runtime.id || !tabId) return;
    const kept = message.kept;
    queue = queue.then(() => mark(tabId, kept)).catch(() => {}); // in order: hidden then shown at once ends shown
  });
}
