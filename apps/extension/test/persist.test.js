// @ts-check
// Firefox's persistent storage (src/persist.js): asked under Firefox only, once; a refusal or a missing API is no error.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isFirefox, persistStorage } from '../src/persist.js';

/** @param {{ persisted?: boolean, grants?: boolean, fails?: boolean }} o */
function storage(o) {
  const calls = { persist: 0 };
  return {
    calls,
    persisted: () => Promise.resolve(o.persisted ?? false),
    persist: () => {
      calls.persist += 1;
      return o.fails ? Promise.reject(new Error('no')) : Promise.resolve(o.grants ?? true);
    },
  };
}

describe('the persistent storage', () => {
  it('is asked under Firefox, not again once given', async () => {
    const s = storage({});
    assert.equal(await persistStorage(s, true), true);
    assert.equal(s.calls.persist, 1);
    const kept = storage({ persisted: true });
    assert.equal(await persistStorage(kept, true), true);
    assert.equal(kept.calls.persist, 0);
  });

  it('is never asked elsewhere, and a refusal or a failure is said as false', async () => {
    const chrome = storage({});
    assert.equal(await persistStorage(chrome, false), false);
    assert.equal(chrome.calls.persist, 0);
    assert.equal(await persistStorage(storage({ grants: false }), true), false);
    assert.equal(await persistStorage(storage({ fails: true }), true), false);
    assert.equal(await persistStorage(undefined, true), false);
  });

  it('knows Firefox by its pages’ scheme', () => {
    assert.equal(isFirefox('moz-extension://abc/'), true);
    assert.equal(isFirefox('chrome-extension://abc/'), false);
  });
});
