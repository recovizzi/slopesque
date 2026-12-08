// @ts-check
// What a release publishes, as the tools find it from this clone: the GitHub repository (the `origin` remote), the
// server's image on GHCR (named as the Release workflow names it: ghcr.io/<owner>/<repository>-server, lowercase) and
// the latest version whose release built that image (a tag `vX.Y.Z` whose message says « portée : tout | serveur »,
// as `pnpm release` writes it and the workflow reads it; no « portée » line: « tout »).

/** A tag of a version. */
export const VERSION_TAG = /^v\d+\.\d+\.\d+$/;

/** The GitHub repository `owner/name` of a remote's address — a URL (https, ssh) or scp-like (`git@host:owner/name`,
 *  even through an SSH alias) —, or null (a local path, no remote).
 *  @param {string} url */
export function githubRepo(url) {
  const m = /^(?:[a-z+]+:\/\/(?:[^@/]+@)?[^/]+\/|(?:[^@/:]+@)?[^/:]+:)([^/:]+)\/([^/]+?)(?:\.git)?\/?$/.exec(
    url.trim(),
  );
  return m ? `${m[1]}/${m[2]}` : null;
}

/** The server's image of a repository on GHCR, without its tag. @param {string} repo `owner/name` */
export const serverImage = repo => `ghcr.io/${repo.toLowerCase()}-server`;

/** The release's scope said by a tag's message. @param {string} message */
export const releaseScope = message => /^portée : (\S+)/m.exec(message)?.[1] ?? 'tout';

/** The latest version tag whose release built the server's image, or null: the tags newest first, `messageOf` reads a
 *  tag's message (only as far as needed).
 *  @param {string[]} tags @param {(tag: string) => string} messageOf */
export function latestServerTag(tags, messageOf) {
  for (const tag of tags) if (VERSION_TAG.test(tag) && releaseScope(messageOf(tag)) !== 'extension') return tag;
  return null;
}
