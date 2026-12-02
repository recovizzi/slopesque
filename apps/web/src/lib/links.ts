// Links in the chat: a text followed by a dot and a known domain extension (« fr.wikipedia.org/wiki/Tarot »), or an
// address with http(s)://, becomes a link (its own look, opened in a new tab: <RichText>, from lib/rich-text.ts). The
// preview of a message's first link is read by the server (features/chat/messages/LinkPreview.tsx shows it).
// See openspec/changes/define-game-concept/specs/chat-activity/spec.md (Liens dans les messages, Aperçu des liens).

/** The usual domain extensions (V1: the whole IANA list). Without http(s)://, only these make a link: « photo.png »
 *  or « M.Dupont » stay text. */
const TLDS = new Set(
  (
    'com net org fr io dev app gg tv be ch ca eu co uk de es it nl pt pl se no fi dk at cz ie lu mc re ' +
    'me info xyz ai so ly to fm us jp cn ru br in au nz ma tn dz sn ci cm qc biz pro edu gov int link page site online ' +
    'store shop tech art games fun blog news wiki live social world cloud studio media email one top club lol zone ' +
    'network digital space today video music radio tools team works agency gratis paris bzh alsace corsica'
  ).split(' '),
);

const LINK =
  /(?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,24})(?::\d{2,5})?(?:[/?#][^\s<>"]*)?/gi;
const TRAIL = /[.,;:!?…»"')\]]+$/;

interface Found {
  start: number;
  end: number;
  text: string;
  href: string;
}

/** The links of a text: where, as written, and their address (https:// added when missing). */
export function findLinks(text: string): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(LINK)) {
    let t = m[0];
    const start = m.index!,
      before = text[start - 1];
    if (before && /[@\w.\-/]/.test(before)) continue; // an e-mail, or inside a word
    const scheme = /^https?:\/\//i.test(t);
    const host = t.replace(/^https?:\/\//i, '').split(/[/?#:]/)[0];
    if (!scheme && !TLDS.has(host.split('.').pop()!.toLowerCase())) continue;
    // a dot, a comma or a closing bracket that ends the sentence isn't part of the link (a bracket opened in it is)
    let cut = t.match(TRAIL)?.[0] ?? '';
    while (
      cut.startsWith(')') &&
      (t.slice(0, t.length - cut.length).match(/\(/g)?.length ?? 0) >
        (t.slice(0, t.length - cut.length).match(/\)/g)?.length ?? 0)
    )
      cut = cut.slice(1);
    t = t.slice(0, t.length - cut.length);
    if (!t.includes('.')) continue;
    out.push({ start, end: start + t.length, text: t, href: scheme ? t : `https://${t}` });
  }
  return out;
}

/** A plain click (left button, no modifier): the chat's own to handle; the others stay the browser's (a new tab). */
export const isPlainClick = (e: {
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
