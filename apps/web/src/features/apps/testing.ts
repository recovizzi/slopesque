// What the tests of the apps and of the features that open one use of the applications mode (nothing else imports it):
// the store to read and to drive, and the mode brought back to a panel just loaded — nothing open, no memory kept in
// the cache nor on the device, no request waiting.
import { dropCache } from './memory';
import { NO_APPS } from './model';
import { resetRequests } from './open';
import { useApps } from './store';

export { useApps };

/** The mode brought back to nothing; `scope` (« server|account »): the apps kept for it loaded, as the panel opens. */
export function resetApps(scope = '') {
  for (const k of Object.keys(localStorage)) if (k.startsWith('slp-app:')) localStorage.removeItem(k);
  dropCache();
  resetRequests();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  if (scope) useApps.getState().load(scope);
}
