// The Navigateur's frame bypass (features/browser/bypass.ts), read from the panel's page (an extension page: it has the
// declarativeNetRequest API): its session rule — the frames the panel itself navigates (its host as initiator), in its
// tab, X-Frame-Options and Content-Security-Policy removed —, then none once the app is closed. The rule's effect on a
// real site can't be seen here: a response fulfilled by the harness (ctx.route) is not touched by the rules (measured,
// tests/e2e/spike/frame-scope.mjs).
import { until } from '../lib.mjs';

const rules = frame => frame.evaluate(() => chrome.declarativeNetRequest.getSessionRules());

export async function bypassRuleIn(frame) {
  const [tab, host] = await frame.evaluate(async () => [(await chrome.tabs.getCurrent()).id, location.host]);
  return until(async () => {
    const r = await rules(frame);
    return (
      r.length === 1 &&
      r[0].id === tab &&
      `${r[0].condition.initiatorDomains}|${r[0].condition.resourceTypes}|${r[0].condition.tabIds}` ===
        `${host}|sub_frame|${tab}` &&
      r[0].action.responseHeaders.map(h => `${h.header}:${h.operation}`).join() ===
        'x-frame-options:remove,content-security-policy:remove'
    );
  });
}

export const bypassRuleGone = frame => until(async () => (await rules(frame)).length === 0);
