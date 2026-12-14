// The name of a published book's address (`<domain>/<name>/`): a pure function shared by the panel and the server,
// which folds and checks again whatever the panel sends. First come, first served among the books online; a name too
// short is not reserved.
import { z } from 'zod';
import { foldName } from './name-fold.js';

export const PUBLISH_NAME_MIN = 4;
export const PUBLISH_NAME_MAX = 60;

/** The names the site keeps for itself, compared after folding. */
export const RESERVED_BOOK_NAMES: readonly string[] = [
  'admin',
  'api',
  'assets',
  'static',
  'media',
  'embed',
  'files',
  'reader',
  'lecteur',
  'robots',
  'favicon',
  'sitemap',
  'index',
  'www',
  'mail',
  'help',
  'aide',
  'about',
  'contact',
  'login',
  'signup',
  'settings',
  'slopesque',
  'books',
  'livres',
  'livre',
  'book',
  'ma-petite-histoire',
];

/** Why a name is refused: `too-short` is the one the author is warned about (F-145j), the others block as well. */
export type PublishNameReason = 'empty' | 'too-short' | 'too-long' | 'reserved';

export type PublishNameCheck = { ok: true; name: string } | { ok: false; name: string; reason: PublishNameReason };

/** What the author typed, folded, and whether that name can be taken. */
export function checkPublishName(input: string): PublishNameCheck {
  const name = foldName(input);
  if (name === '') return { ok: false, name, reason: 'empty' };
  if (name.length < PUBLISH_NAME_MIN) return { ok: false, name, reason: 'too-short' };
  if (name.length > PUBLISH_NAME_MAX) return { ok: false, name, reason: 'too-long' };
  if (RESERVED_BOOK_NAMES.includes(name)) return { ok: false, name, reason: 'reserved' };
  return { ok: true, name };
}

/** A name as stored: already folded, and acceptable. */
export const PublishNameSchema = z.string().refine(name => checkPublishName(name).ok && foldName(name) === name, {
  message: 'not a folded, available publish name',
});
