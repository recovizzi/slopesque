// @ts-check
// Slopesque's site in Caddy, written from infra/Caddyfile.template by `pnpm deploy:prod`: Slopesque's block for
// PROD_PUBLIC_URL's host and, with `--books`, the published books' block (between `# books:begin` and `# books:end`) for
// PROD_BOOKS_URL's host. The domains come from your .env only, never from the repository.

const BOOKS_BLOCK = /^# books:begin[^\n]*\n([\s\S]*?)^# books:end[^\n]*\n?/m;

/** The host of an https origin (`https://domain`, no path), or null.
 * @param {string} url */
export function httpsHost(url) {
  return /^https:\/\/[a-z0-9.-]+$/i.test(url) ? new URL(url).host : null;
}

/** The site's file: Slopesque's block, and the books' one when `booksDomain` is given (`{{UPSTREAM}}` left to the
 * machine's caddy.sh).
 * @param {string} template @param {{ domain: string, booksDomain: string | null }} hosts */
export function caddySite(template, { domain, booksDomain }) {
  if (!BOOKS_BLOCK.test(template))
    throw new Error('infra/Caddyfile.template : le bloc des livres manque (# books:begin … # books:end)');
  if (booksDomain !== null && booksDomain.toLowerCase() === domain.toLowerCase())
    throw new Error('le domaine des livres doit être un autre domaine que celui de Slopesque');
  return template
    .replace(BOOKS_BLOCK, booksDomain === null ? '' : '$1')
    .replaceAll('{{DOMAIN}}', domain)
    .replaceAll('{{BOOKS_DOMAIN}}', booksDomain ?? '');
}
