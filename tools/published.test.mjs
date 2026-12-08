// @ts-check
// `pnpm test:tools`: what a release publishes, as the deploy finds it (tools/published.mjs).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { githubRepo, latestServerTag, releaseScope, serverImage } from './published.mjs';

describe('published', () => {
  it('reads the GitHub repository of the origin remote, whatever its form', () => {
    for (const url of [
      'git@github.com:Owner/slopesque.git',
      'git@github.com-alias:Owner/slopesque.git',
      'https://github.com/Owner/slopesque',
      'https://github.com/Owner/slopesque.git',
      'ssh://git@github.com/Owner/slopesque.git',
      'https://github.com/Owner/slopesque/\n',
    ])
      assert.equal(githubRepo(url), 'Owner/slopesque', url);
    assert.equal(githubRepo(''), null);
    assert.equal(githubRepo('slopesque'), null);
    assert.equal(githubRepo('/home/me/projects/slopesque'), null); // a local clone's path
    assert.equal(githubRepo('../slopesque.git'), null);
  });

  it('names the server image as the Release workflow does: lowercase, the repository and -server', () => {
    assert.equal(serverImage('Owner/Slopesque'), 'ghcr.io/owner/slopesque-server');
  });

  it('reads the scope a tag message says, « tout » when it says none', () => {
    assert.equal(releaseScope('Slopesque v0.1.0\n\nportée : extension\n'), 'extension');
    assert.equal(releaseScope('Slopesque v0.2.0\n\nportée : tout\nextension minimale : 0.2.0\n'), 'tout');
    assert.equal(releaseScope('Slopesque v0.0.1\n'), 'tout');
  });

  it('picks the latest version whose release built the server image', () => {
    /** @type {Record<string, string>} */
    const messages = {
      'v0.3.1': 'portée : extension',
      'v0.3.0': 'portée : serveur',
      'v0.2.0': 'portée : tout',
      'v0.1.0': 'portée : extension',
    };
    const read = (/** @type {string} */ tag) => messages[tag] ?? '';
    assert.equal(latestServerTag(['v0.3.1', 'v0.3.0', 'v0.2.0', 'v0.1.0'], read), 'v0.3.0');
    assert.equal(latestServerTag(['v0.1.0'], read), null); // an extension-only release: no server image
    assert.equal(latestServerTag([''], read), null); // no tag at all
    assert.equal(latestServerTag(['v1.0.0-rc.1', 'v0.2.0'], read), 'v0.2.0');
  });
});
