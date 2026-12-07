// @ts-check
// `pnpm test:tools`: the release's guard (release-guard.mjs) on the protocol's changes.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { guardMessage, nextIncompatible, protocolGuard, protocolIn } from './release-guard.mjs';

const changed = { lastTag: 'v0.1.0', before: 1, now: 2, scope: 'tout', minExt: true, version: '0.2.0' };

describe('release guard', () => {
  it('reads PROTOCOL_VERSION in the constants', () => {
    assert.equal(protocolIn('/** … */\nexport const PROTOCOL_VERSION = 2;\n'), 2);
    assert.equal(protocolIn('nothing here'), null);
    assert.equal(protocolIn(''), null);
  });
  it('knows the next incompatible version', () => {
    assert.equal(nextIncompatible('v0.1.0'), '0.2.0');
    assert.equal(nextIncompatible('0.4.7'), '0.5.0');
    assert.equal(nextIncompatible('v1.2.3'), '2.0.0');
  });
  it('lets anything go when the protocol is unchanged, or at the first release', () => {
    const same = { ...changed, now: 1, scope: 'extension', minExt: false, version: '0.1.1' };
    assert.deepEqual(protocolGuard(same), { changed: false, problems: [] });
    assert.deepEqual(protocolGuard({ ...same, lastTag: '', before: null }), { changed: false, problems: [] });
  });
  it('lets a changed protocol go with everything released together, --min-extension and 0.2.0', () => {
    assert.deepEqual(protocolGuard(changed), { changed: true, problems: [] });
    assert.equal(guardMessage(protocolGuard(changed), changed), null);
    assert.deepEqual(protocolGuard({ ...changed, version: '1.0.0' }).problems, []);
  });
  it('refuses a changed protocol without --min-extension', () => {
    const r = { ...changed, minExt: false };
    const g = protocolGuard(r);
    assert.equal(g.problems.length, 1);
    assert.match(guardMessage(g, r) ?? '', /--min-extension est obligatoire/);
    assert.match(guardMessage(g, r) ?? '', /pnpm release 0\.2\.0 --min-extension/);
  });
  it('refuses a changed protocol released by halves: the extension alone, or the server alone', () => {
    for (const scope of ['extension', 'serveur'])
      assert.match(protocolGuard({ ...changed, scope }).problems.join(), /portée « tout »/);
  });
  it('refuses a changed protocol in a compatible version (a patch)', () => {
    const r = { ...changed, version: '0.1.1' };
    assert.match(guardMessage(protocolGuard(r), r) ?? '', /0\.2\.0 au moins/);
    assert.match(
      protocolGuard({ ...changed, lastTag: 'v1.3.0', version: '1.4.0' }).problems.join(),
      /2\.0\.0 au moins/,
    );
  });
  it("refuses when the last release's protocol can't be read", () => {
    assert.match(protocolGuard({ ...changed, before: null }).problems.join(), /illisible dans v0\.1\.0/);
  });
});
