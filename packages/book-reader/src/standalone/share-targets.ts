// What « Partager » shares and where: the published page's own address, title and preview picture (its Open Graph,
// written by `bookPage` only on a published page: a downloaded file or an archive has none, so no button), and the
// share menu's targets, in their order, each one's documented share address built from them. Pure: nothing leaves
// the page until the reader follows one of these addresses (share.ts draws them as links).
import { word, type Lang } from '../i18n.js';
import type { BrandMark, LineMark } from './share-icons.js';

/** What a published page shares. */
export interface Shared {
  title: string;
  /** Its own address (`og:url`), absolute. */
  url: string;
  /** Its preview picture (`og:image`), absolute; null: none. */
  image: string | null;
}

/** An absolute web address, else null (a page's meta is data: an address that is no web one shares nothing). */
function webAddress(raw: string | null | undefined, base: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw, base);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/** What the page shares: null when it has no address of its own (the single file, the site archive). */
export function sharedOf(doc: Document): Shared | null {
  const og = (p: string) => doc.querySelector(`meta[property="${p}"]`)?.getAttribute('content') ?? null;
  const url = webAddress(og('og:url'), doc.baseURI);
  if (!url) return null;
  return { title: og('og:title') || doc.title, url, image: webAddress(og('og:image'), doc.baseURI) };
}

/** How a target's button reads to a screen reader: « Partager sur WhatsApp », « Envoyer par SMS ». */
export type Verb = 'shareOn' | 'sendBy';

export interface Target {
  id: BrandMark | Extract<LineMark, 'sms' | 'email'>;
  /** The name under its mark: the brand's, or a word in the book's language. */
  name(lang: Lang): string;
  verb: Verb;
  /** Answered only by a phone's apps (a computer has no SMS). */
  touchOnly: boolean;
  /** Its address with the book in it; null: this book cannot go there (Pinterest pins a picture). */
  href(s: Shared, lang: Lang): string | null;
}

const enc = encodeURIComponent;
/** The words sent with the link where a target takes one text only: « « Titre », un livre à feuilleter : <url> ». */
export const message = (s: Shared, lang: Lang) => word(lang, 'shareMessage', { title: s.title, url: s.url });
const brand = (name: string) => () => name;

/** The targets, in the menu's order: what a French family uses most first (messaging, then social networks). The
 *  addresses are each service's documented share address, Facebook's aside: `sharer.php`, the
 *  one its own share button opens, has no page of its own in Meta's documentation. */
export const TARGETS: readonly Target[] = [
  {
    id: 'whatsapp',
    name: brand('WhatsApp'),
    verb: 'shareOn',
    touchOnly: false,
    href: (s, lang) => `https://wa.me/?text=${enc(message(s, lang))}`,
  },
  {
    id: 'sms',
    name: lang => word(lang, 'sms'),
    verb: 'sendBy',
    touchOnly: true,
    // no recipient: `?&` read by Android (`?body=`) and iOS (`&body=`) alike
    href: (s, lang) => `sms:?&body=${enc(message(s, lang))}`,
  },
  {
    id: 'email',
    name: lang => word(lang, 'email'),
    verb: 'sendBy',
    touchOnly: false,
    href: (s, lang) => `mailto:?subject=${enc(s.title)}&body=${enc(message(s, lang))}`,
  },
  {
    id: 'facebook',
    name: brand('Facebook'),
    verb: 'shareOn',
    touchOnly: false,
    href: s => `https://www.facebook.com/sharer/sharer.php?u=${enc(s.url)}`,
  },
  {
    id: 'pinterest',
    name: brand('Pinterest'),
    verb: 'shareOn',
    touchOnly: false,
    href: s =>
      s.image &&
      `https://www.pinterest.com/pin/create/button/?url=${enc(s.url)}&media=${enc(s.image)}&description=${enc(s.title)}`,
  },
  {
    id: 'telegram',
    name: brand('Telegram'),
    verb: 'shareOn',
    touchOnly: false,
    href: s => `https://t.me/share/url?url=${enc(s.url)}&text=${enc(s.title)}`,
  },
  {
    id: 'x',
    name: brand('X'),
    verb: 'shareOn',
    touchOnly: false,
    href: s => `https://x.com/intent/tweet?text=${enc(s.title)}&url=${enc(s.url)}`,
  },
  {
    id: 'bluesky',
    name: brand('Bluesky'),
    verb: 'shareOn',
    touchOnly: false,
    href: (s, lang) => `https://bsky.app/intent/compose?text=${enc(message(s, lang))}`,
  },
  {
    id: 'threads',
    name: brand('Threads'),
    verb: 'shareOn',
    touchOnly: false,
    href: s => `https://www.threads.com/intent/post?text=${enc(s.title)}&url=${enc(s.url)}`,
  },
];

/** The targets this device shows, with their addresses. */
export function targetsFor(s: Shared, lang: Lang, touch: boolean): Array<{ target: Target; href: string }> {
  return TARGETS.filter(t => touch || !t.touchOnly).flatMap(target => {
    const href = target.href(s, lang);
    return href ? [{ target, href }] : [];
  });
}

/** A web address opens in a new tab; `mailto:` and `sms:` hand over to an app, in place. */
export const opensTab = (href: string) => /^https:/.test(href);
