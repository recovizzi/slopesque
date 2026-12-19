// The slug of a book: the base of the names of its downloaded files (`<slug>.html`, `<slug>.epub`…), and the name
// proposed for its address.
import { z } from 'zod';
import { foldName } from './name-fold.js';

export const SLUG_MAX = 60;
/** What a title without a letter or a digit gives. */
export const FALLBACK_SLUG = 'livre';

export const SlugSchema = z
  .string()
  .max(SLUG_MAX)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** The slug of a title: folded, cut to `SLUG_MAX` without a dash left at the end, `FALLBACK_SLUG` when nothing is left. */
export function slugFromTitle(title: string): string {
  const slug = foldName(title).slice(0, SLUG_MAX).replace(/-$/u, '');
  return slug === '' ? FALLBACK_SLUG : slug;
}

/** A book retitled: its slug follows the new title while it is still the one the old title gave (never one its author
 *  chose). */
export const retitle = (book: { title: string; slug: string }, title: string): { title: string; slug: string } => ({
  title,
  slug: book.slug === slugFromTitle(book.title) ? slugFromTitle(title) : book.slug,
});
