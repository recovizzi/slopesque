// The books host's own pages (T-187, F-164b): `/` without its home book — a few words, no list —, the page of a book
// no longer online (404), the one of a storage that does not answer (503), each with the books' icon, and their small
// style sheet, served under `/_/` by its fingerprint (the CSP refuses an inline style). French, as the site is, and
// named after the tool only (the books host never names the game around it). And `robots.txt`: the link preview
// robots may read everything (a group each, by the token their makers document), any other robot nothing — search
// engines included: a robot follows the most specific group naming it (RFC 9309), and every answer says `noindex`.
import { BOOK_SITE_NAME, NIGHT_BLUE } from '@slopesque/book';
import { sha256 } from '../hash.js';
import { PAGE_ICON } from './book-icon.js';

const CSS = `:root{color-scheme:dark}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:${NIGHT_BLUE};color:#eef0f6;
font:17px/1.5 system-ui,sans-serif;text-align:center}
main{max-width:32rem;padding:2rem}
h1{font-size:1.5rem;margin:0 0 .75rem}
p{margin:.5rem 0;color:#c3c8d8}
`;

export const SITE_CSS = {
  name: `site-${sha256(CSS).slice(0, 16)}.css`,
  body: Buffer.from(CSS),
};

/** The link preview robots: X, Facebook and Messenger, LinkedIn, Discord, Telegram, Slack. */
export const PREVIEW_ROBOTS = [
  'Twitterbot',
  'facebookexternalhit',
  'LinkedInBot',
  'Discordbot',
  'TelegramBot',
  'Slackbot-LinkExpanding',
] as const;

export const ROBOTS = [...PREVIEW_ROBOTS.map(r => `User-agent: ${r}\nAllow: /\n`), 'User-agent: *\nDisallow: /\n'].join(
  '\n',
);

const page = (title: string, lines: string[]) =>
  Buffer.from(
    [
      '<!doctype html>',
      '<html lang="fr">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${title}</title>`,
      `<meta name="theme-color" content="${NIGHT_BLUE}">`,
      `<link rel="icon" href="${PAGE_ICON.href}">`,
      `<link rel="apple-touch-icon" href="${PAGE_ICON.touch}">`,
      `<link rel="stylesheet" href="/_/${SITE_CSS.name}">`,
      '</head>',
      '<body>',
      '<main>',
      `<h1>${title}</h1>`,
      ...lines.map(l => `<p>${l}</p>`),
      '</main>',
      '</body>',
      '</html>',
      '',
    ].join('\n'),
  );

export function sitePages(days: number) {
  return {
    home: page(BOOK_SITE_NAME, ['Les livres se partagent par lien.', `Chaque livre reste en ligne ${days} jours.`]),
    gone: page("Ce livre n'est plus en ligne.", [`Les livres publiés restent ${days} jours.`]),
    down: page('Livre momentanément indisponible.', ['Réessaie plus tard.']),
  };
}
