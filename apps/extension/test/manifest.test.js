// @ts-check
// The extension's manifest (tools/manifest.mjs): Ma Petite Histoire's storage without the quota (`unlimitedStorage`),
// its automatic backups' permission asked at first use (`downloads`, optional), the rest as it was.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extensionManifest } from '../tools/manifest.mjs';

const manifest = (release = false) =>
  extensionManifest({ name: release ? 'Slopesque' : 'Slopesque (dev)', version: '1.2.3', description: 'x', release });

describe('the manifest', () => {
  it('keeps the books without a quota, and asks for the downloads only when used', () => {
    const m = manifest();
    assert.ok(m.permissions.includes('unlimitedStorage'));
    assert.ok(!m.permissions.includes(/** @type {never} */ ('downloads')));
    assert.deepEqual(m.optional_permissions, ['webNavigation', 'downloads']);
  });

  it('is the same for both builds but their name and gecko id', () => {
    const dev = manifest(),
      release = manifest(true);
    assert.equal(dev.browser_specific_settings.gecko.id, 'slopesque-dev@recovizzi');
    assert.equal(release.browser_specific_settings.gecko.id, 'slopesque@recovizzi');
    assert.deepEqual(release.permissions, dev.permissions);
    assert.equal(release.version, '1.2.3');
    assert.equal(dev.content_security_policy.extension_pages, "script-src 'self'; object-src 'self'");
  });
});
