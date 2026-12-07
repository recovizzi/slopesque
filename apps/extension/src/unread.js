// @ts-check
// The badge on the extension's icon (openspec add-unread-badge, « Bulle de l'icône »): while the panel is closed, the
// players' messages of the room open last that the panel hasn't shown — the native corner badge, red, blue when one of
// them mentions me, « 1 » to « 9 », « 9+ », nothing at 0; under the setting, maybe only the mentions (always, or in a
// game). Every 30 s an alarm wakes the service worker, which asks the server (POST /api/unread: the
// device's code in the body) how many came after the last one the panel saw (`slp-seen`, written by the panel while it
// is open and visible), how many of them mention me, and whether the room is in a game. The panel writing a new mark empties the badge: opening it clears it. The rule, the setting
// and the writing are the shared ones (`@slopesque/shared/unread`), as on the drawer's button. Whatever fails (no
// server, no network, a refusal): no badge, nothing logged.
import { STORAGE_KEYS } from '@slopesque/shared/panel-wire';
import { countText, notifyMode, unreadBadge } from '@slopesque/shared/unread';

const ALARM = 'slp-unread',
  EVERY = 0.5; // minutes: 30 s, Chrome's floor (Chrome 120+; older ones round it up to 1 min)
const DEVICE = STORAGE_KEYS.device,
  SEEN = STORAGE_KEYS.seen;
/** The badge's colours, by tone, the panel's Counter's: red for the players' messages, blue when one mentions me. They
 *  mirror the light theme's tokens (apps/web/src/design/tokens/tokens.css, `:root`): a toolbar badge follows no
 *  theme, and a service worker reads no CSS. */
const COLORS = {
  danger: '#d93d42', // --danger
  accent: '#5b5bd6', // --accent
};
const WHITE = '#ffffff';

/**
 * @typedef {{ code?: string, server?: string, roomKey?: string, notify?: import('@slopesque/shared/unread').NotifyMode }} Device
 * @typedef {{ room: string, id: number }} Seen
 */

/** @param {number} count @param {import('@slopesque/shared/unread').UnreadTone} tone */
async function show(count, tone = 'danger') {
  await chrome.action.setBadgeText({ text: countText(count) });
  if (!count) return;
  await chrome.action.setBadgeBackgroundColor({ color: COLORS[tone] });
  await chrome.action.setBadgeTextColor?.({ color: WHITE }); // Chrome 110+, Firefox 63+: else the browser's choice
}

/** @returns {Promise<{ device: Device | null, seen: Seen | null }>} */
async function read() {
  const got = await chrome.storage.local.get({ [DEVICE]: null, [SEEN]: null });
  return { device: /** @type {Device | null} */ (got[DEVICE]), seen: /** @type {Seen | null} */ (got[SEEN]) };
}

/** Asks the server, then shows the count under the setting. */
async function poll() {
  const { device: d, seen } = await read();
  const mode = notifyMode(d?.notify); // an unknown value (another version's): the default
  // nothing to count: no account, no room, nothing seen in this room yet (the panel never showed it), or the setting
  // shows nothing whatever comes (« Désactivées »)
  if (!d?.code || !d.server || !d.roomKey || seen?.room !== d.roomKey || mode === 'off') return show(0);
  try {
    const r = await fetch(`${d.server.replace(/\/+$/, '')}/api/unread`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: d.code, room: d.roomKey, since: seen.id }),
      signal: AbortSignal.timeout(10_000),
    });
    /** @type {import('@slopesque/shared').UnreadResult | null} */
    const answer = r.ok ? await r.json() : null;
    const now = (await read()).seen;
    if (now?.room !== seen.room || now.id !== seen.id) return; // the panel saw more meanwhile (it emptied the badge)
    if (!answer?.ok) return show(0);
    const { count, mentions, inGame } = answer.value;
    const badge = unreadBadge({ count, mentions }, mode, inGame);
    await show(badge.count, badge.tone);
  } catch {
    await show(0); // the server stopped, no network, a timeout: no badge, and no error
  }
}

/** The alarm, made again when missing (alarms may not survive a browser restart, nor a one-off alarm of the same name). */
async function ensureAlarm() {
  if (!(await chrome.alarms.get(ALARM))) await chrome.alarms.create(ALARM, { periodInMinutes: EVERY });
}

/** A step of the badge that may fail (the storage, the badge itself): never an uncaught rejection, never a log.
 *  @param {Promise<unknown>} step */
const quietly = step => void step.catch(() => {});

/** Registered at the service worker's start (its events wake it). */
export function unreadBadgeListeners() {
  chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === ALARM) quietly(poll().finally(ensureAlarm));
  });
  chrome.runtime.onStartup.addListener(() => quietly(ensureAlarm()));
  chrome.runtime.onInstalled.addListener(() => quietly(ensureAlarm()));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[SEEN]) quietly(show(0)); // the panel shows the room: nothing unread
    if (!changes[DEVICE]) return;
    const was = /** @type {Device | undefined} */ (changes[DEVICE].oldValue),
      is = /** @type {Device | undefined} */ (changes[DEVICE].newValue);
    // another room, account or server: its own count starts when the panel has shown it
    if (was?.roomKey !== is?.roomKey || was?.code !== is?.code || was?.server !== is?.server) quietly(show(0));
    else if (was?.notify !== is?.notify) quietly(poll()); // the setting changed: shown (or hidden) at once
  });
  quietly(ensureAlarm());
}
