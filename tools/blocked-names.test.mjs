// @ts-check
// `pnpm test:tools`: the names an ad blocker refuses.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { blockedName } from './blocked-names.mjs';

describe('blockedName', () => {
  it('finds a module named like a tracker, whatever its extension and case', () => {
    assert.ok(blockedName('packages/book/src/render/fingerprint.ts'));
    assert.ok(blockedName('apps/web/src/x/Beacon.tsx'));
    assert.ok(blockedName('apps/web/src/x/gtag.test.ts'));
  });
  it('finds a folder named like one', () => {
    assert.ok(blockedName('apps/web/src/features/ads/index.ts'));
    assert.ok(blockedName('apps/web/src/x/piwik-bar.ts'));
  });
  it('lets the names the default lists do not block', () => {
    for (const f of ['apps/web/src/features/browser/tracking.ts', 'apps/web/src/design/composites/Banner.tsx'])
      assert.equal(blockedName(f), null);
    assert.equal(blockedName('packages/book/src/render/render-key.ts'), null);
    assert.equal(blockedName('apps/web/src/x/adsense-free.ts'), null);
  });
});
