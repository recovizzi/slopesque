// The books host's own texts (openspec: add-book-app, book-publish « Lecture seule, par lien, jamais indexé »,
// « Chemins du domaine des livres »): `robots.txt` read as a robot reads it (RFC 9309: the group naming its product
// token, case aside, else `*`) — each link preview robot may read everything, a search engine or any other robot
// nothing —, and the site's pages (home without its book, 404, 503) naming the books' icon. No server, no database.
import { describe, expect, it } from 'vitest';
import { PREVIEW_ROBOTS, ROBOTS, sitePages } from '../src/books/book-site.js';
import { PAGE_ICON } from '../src/books/book-icon.js';

interface Group {
  agents: string[];
  rules: { allow: boolean; path: string }[];
}
/** The groups of a robots.txt: user-agent lines in a row open one, its rules follow (RFC 9309). */
function groups(text: string): Group[] {
  const out: Group[] = [];
  let open: Group | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const [key = '', ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (key.trim().toLowerCase() === 'user-agent') {
      if (!open || open.rules.length) out.push((open = { agents: [], rules: [] }));
      open.agents.push(value.toLowerCase());
    } else if (open && ['allow', 'disallow'].includes(key.trim().toLowerCase()))
      open.rules.push({ allow: key.trim().toLowerCase() === 'allow', path: value });
  }
  return out;
}
/** The rules a robot of this product token follows: every group naming it (merged), else every `*` group. */
function rulesFor(text: string, token: string) {
  const all = groups(text);
  const named = all.filter(g => g.agents.includes(token.toLowerCase()));
  return (named.length ? named : all.filter(g => g.agents.includes('*'))).flatMap(g => g.rules);
}
/** May the robot read this path: the longest matching rule wins, `allow` on a tie, all allowed without one. */
function allowed(text: string, token: string, path: string) {
  const match = rulesFor(text, token)
    .filter(r => r.path !== '' && path.startsWith(r.path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return match[0]?.allow ?? true;
}

describe('robots.txt of the books host', () => {
  it('lets each link preview robot read every book, in a group of its own', () => {
    expect([...PREVIEW_ROBOTS]).toEqual([
      'Twitterbot',
      'facebookexternalhit',
      'LinkedInBot',
      'Discordbot',
      'TelegramBot',
      'Slackbot-LinkExpanding',
    ]);
    for (const robot of PREVIEW_ROBOTS) {
      expect(
        groups(ROBOTS).filter(g => g.agents.includes(robot.toLowerCase())),
        robot,
      ).toHaveLength(1);
      for (const path of ['/', '/pipo-le-petit-nuage/', '/pipo-le-petit-nuage/og.jpg', '/_/home/og.jpg'])
        expect(allowed(ROBOTS, robot, path), `${robot} ${path}`).toBe(true);
    }
  });

  it('refuses every other robot, search engines first, and names no other', () => {
    for (const robot of ['Googlebot', 'Bingbot', 'GPTBot', 'meta-externalagent', 'meta-webindexer', 'Slackbot'])
      for (const path of ['/', '/pipo-le-petit-nuage/', '/pipo-le-petit-nuage/og.jpg'])
        expect(allowed(ROBOTS, robot, path), `${robot} ${path}`).toBe(false);
    expect(groups(ROBOTS).map(g => g.agents)).toEqual([...PREVIEW_ROBOTS.map(r => [r.toLowerCase()]), ['*']]);
    expect(ROBOTS.endsWith('User-agent: *\nDisallow: /\n')).toBe(true);
  });
});

describe('the books host’s pages', () => {
  it('name the books’ icon, the tab’s and Apple’s, and the night blue', () => {
    const pages = sitePages(30);
    for (const [name, body] of Object.entries(pages)) {
      const html = body.toString('utf8');
      expect(html, name).toContain(`<link rel="icon" href="${PAGE_ICON.href}">`);
      expect(html, name).toContain(`<link rel="apple-touch-icon" href="${PAGE_ICON.touch!}">`);
      expect(html, name).toContain('<meta name="theme-color" content="#1b2133">');
    }
    expect(PAGE_ICON.href).toMatch(/^\/_\/book-icon-[0-9a-f]{16}\.svg$/);
    expect(PAGE_ICON.touch).toMatch(/^\/_\/book-icon-[0-9a-f]{16}-180\.png$/);
  });
});
