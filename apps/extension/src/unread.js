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
import { ACCENT, DANGER, WHITE } from './colors.js';

const ALARM = 'slp-unread',
  EVERY = 0.5; // minutes: 30 s, Chrome's floor (Chrome 120+; older ones round it up to 1 min)
const DEVICE = STORAGE_KEYS.device,
  SEEN = STORAGE_KEYS.seen;
/** The badge's colours, by tone, the panel's Counter's: red for the players' messages, blue when one mentions me. */
const COLORS = { danger: DANGER, accent: ACCENT };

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

/** What to ask the server, or null when there is nothing to count: no account, no room, nothing seen in this room yet
 *  (the panel never showed it), or the setting shows nothing whatever comes (« Désactivées »).
 *  @param {Device | null} d @param {Seen | null} seen @param {import('@slopesque/shared/unread').NotifyMode} mode
 *  @returns {{ url: string, body: { code: string, room: string, since: number } } | null} */
export function unreadQuery(d, seen, mode) {
  if (!d?.code || !d.server || !d.roomKey || seen?.room !== d.roomKey || mode === 'off') return null;
  return { url: `${d.server.replace(/\/+$/, '')}/api/unread`, body: { code: d.code, room: d.roomKey, since: seen.id } };
}

/** The badge for the server's answer (none for a refusal or no answer); null when the panel saw more meanwhile (it
 *  emptied the badge: the answer is stale).
 *  @param {import('@slopesque/shared').UnreadResult | null} answer @param {Seen} asked @param {Seen | null} now
 *  @param {import('@slopesque/shared/unread').NotifyMode} mode
 *  @returns {{ count: number, tone: import('@slopesque/shared/unread').UnreadTone } | null} */
export function answeredBadge(answer, asked, now, mode) {
  if (now?.room !== asked.room || now.id !== asked.id) return null;
  if (!answer?.ok) return { count: 0, tone: 'danger' };
  const { count, mentions, inGame } = answer.value;
  return unreadBadge({ count, mentions }, mode, inGame);
}

/** Asks the server, then shows the count under the setting. */
async function poll() {
  const { device, seen } = await read();
  const mode = notifyMode(device?.notify); // an unknown value (another version's): the default
  const query = unreadQuery(device, seen, mode);
  if (!query || !seen) return show(0);
  try {
    const r = await fetch(query.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(query.body),
      signal: AbortSignal.timeout(10_000),
    });
    /** @type {import('@slopesque/shared').UnreadResult | null} */
    const answer = r.ok ? await r.json() : null;
    const badge = answeredBadge(answer, seen, (await read()).seen, mode);
    if (badge) await show(badge.count, badge.tone);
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
