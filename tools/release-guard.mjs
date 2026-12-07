// @ts-check
// The guard of `pnpm release` (tools/release.mjs; openspec update-protocol-v2): a protocol change since the last
// release is published so that an installed extension of the old protocol is told the right version to install.
// Pure functions, tested by release-guard.test.mjs (`pnpm test:tools`).

/** PROTOCOL_VERSION as written in packages/shared/src/constants.ts; null when it can't be read. */
/** @param {string | null | undefined} source */
export const protocolIn = source => {
  const m = /export const PROTOCOL_VERSION = (\d+);/.exec(source ?? '');
  return m ? Number(m[1]) : null;
};

/** @param {string} v @returns {number[]} */
const parts = v => {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error(`version non semver : « ${v} »`);
  return m.slice(1).map(Number);
};
/** @param {string} a @param {string} b */
const below = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  return (x[0] - y[0] || x[1] - y[1] || x[2] - y[2]) < 0;
};

/** The first version after `v` that may break what `v` speaks (semver: before 1.0 the next minor, 0.1.4 → 0.2.0;
 *  from 1.0 the next major, 1.4.2 → 2.0.0). The server's twin: packages/shared handshake.ts `nextIncompatible`. */
/** @param {string} v */
export const nextIncompatible = v => {
  const [major, minor] = parts(v);
  return major === 0 ? `0.${minor + 1}.0` : `${major + 1}.0.0`;
};

/**
 * The protocol since the last release, and what stops this release (none: `problems` empty). When it changed:
 * - the extension and the server together (scope « tout »): an extension alone would speak a protocol the deployed
 *   server refuses; a server alone would refuse every installed extension with no newer one to download;
 * - `--min-extension`: the server then refuses every older extension as `outdated`, its page naming this version;
 * - at least the next incompatible version (0.1.x → 0.2.0): the server names that one to an extension of another
 *   protocol that its minimum doesn't cover (handshake.ts `protocolMinimum`), so it must exist.
 * @param {{ lastTag: string, before: number | null, now: number, scope: string, minExt: boolean, version: string }} r
 */
export function protocolGuard({ lastTag, before, now, scope, minExt, version }) {
  if (!lastTag) return { changed: false, problems: [] }; // the first release: nothing older to tell
  if (before === null)
    return {
      changed: true,
      problems: [`PROTOCOL_VERSION illisible dans ${lastTag} (packages/shared/src/constants.ts)`],
    };
  if (before === now) return { changed: false, problems: [] };
  const least = nextIncompatible(lastTag),
    problems = [];
  if (scope !== 'tout')
    problems.push(
      "l'extension et le serveur doivent partir ensemble (portée « tout ») : l'un sans l'autre parlerait un protocole que l'autre refuse",
    );
  if (!minExt)
    problems.push(
      '--min-extension est obligatoire : le serveur refusera les extensions plus anciennes en nommant la version à installer',
    );
  if (below(version, least))
    problems.push(
      `la version doit être incompatible avec ${lastTag} : ${least} au moins (avant 1.0 la mineure suivante, ensuite la majeure)`,
    );
  return { changed: true, problems };
}

/** The refusal's text, French (the release's language), or null when the release may go. */
/**
 * @param {{ problems: string[] }} guard
 * @param {{ lastTag: string, before: number | null, now: number, version: string }} release
 */
export function guardMessage(guard, { lastTag, before, now, version }) {
  if (!guard.problems.length) return null;
  const least = below(version, nextIncompatible(lastTag)) ? nextIncompatible(lastTag) : version;
  return `le protocole a changé depuis ${lastTag} (PROTOCOL_VERSION ${before ?? '?'} → ${now}) :\n  - ${guard.problems.join('\n  - ')}\n  Relance : pnpm release ${least} --min-extension (portée « tout »)`;
}
