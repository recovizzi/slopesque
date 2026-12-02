// @ts-check
// The Navigateur's session rules (apps/web features/browser/bypass.ts: one per tab, its id the tab's) are removed by
// the panel when the app closes; a tab closed with it open leaves its rule: removed here. A rule left in a tab whose
// page changed matches nothing (only the frames the extension itself navigates in that tab), and goes with the tab.
export function frameRulesCleanup() {
  chrome.tabs.onRemoved.addListener(tabId => {
    chrome.declarativeNetRequest?.updateSessionRules({ removeRuleIds: [tabId] }).catch(() => {});
  });
}
