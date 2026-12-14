// The search of a list by what is typed: no case, no accents (« élodie » finds « Elodie », « ÉLODIE »), every word of
// the query found somewhere in the text, in any order. Pure.
import { foldAccents } from './text';

/** `s` as the search compares it: accents and case folded, spaces squeezed. */
export const searchKey = (s: string) => foldAccents(s).toLowerCase().replace(/\s+/g, ' ').trim();

/** Whether `text` holds every word of `query` (an empty query matches all). */
export function matchesSearch(text: string, query: string): boolean {
  const words = searchKey(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const key = searchKey(text);
  return words.every(w => key.includes(w));
}
