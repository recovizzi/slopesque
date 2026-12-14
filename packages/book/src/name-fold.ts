// Folding a name to the characters an address or a file name keeps: `[a-z0-9]` and single dashes. Shared by the file
// slug of a book and the name of its published address.

const LIGATURES: Readonly<Record<string, string>> = { œ: 'oe', æ: 'ae', ß: 'ss' };
const SEPARATORS = /[\s_'’.]/gu;

/** Lower case; accents removed (decomposed, combining marks dropped; `œ` `æ` `ß` spelled out); spaces, `_`, `'`, `’`
 *  and `.` become dashes; any other character is dropped; dashes repeated are one; none at either end. */
export function foldName(input: string): string {
  return input
    .toLowerCase()
    .replace(/[œæß]/gu, c => LIGATURES[c] ?? c)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(SEPARATORS, '-')
    .replace(/[^a-z0-9-]/gu, '')
    .replace(/-{2,}/gu, '-')
    .replace(/^-|-$/gu, '');
}
