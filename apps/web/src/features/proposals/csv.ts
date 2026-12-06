// The CSV export (openspec: add-proposals-app, « Export CSV »): UTF-8 with its BOM, « ; » between the fields, CRLF, quotes
// by RFC 4180, a field that begins with `=`, `+`, `-` or `@` (or a tab or a return) prefixed with `'` — a spreadsheet
// never runs a player's text as a formula. Every proposition carries its average and its count, rated by me or not
// (decision 11: the deliberate exception to rule 4, the server's `proposal:export`).
import type { ProposalExportRow } from '@slopesque/shared';
import { fmt10 } from './model';

export const CSV_COLUMNS = [
  'id',
  'titre',
  'auteur',
  'publiée le',
  'modifiée le',
  'texte',
  'images',
  'liens',
  'avis',
  'moyenne /10',
  'mon avis /10',
] as const;

/** One field: a formula's first sign neutralised, then quoted when it holds a separator, a quote or a line break. */
export function field(v: string | number | null): string {
  if (v === null) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

const iso = (at: number | null) => (at === null ? null : new Date(at).toISOString());

/** The file's text: the header, then a line per proposition in the order given (the most recent first). `nameOf`
 *  gives an author's name (an account's id; null: a former player). */
export function toCsv(rows: readonly ProposalExportRow[], nameOf: (author: string | null) => string): string {
  const lines = [CSV_COLUMNS.join(';')];
  for (const r of rows)
    lines.push(
      [
        r.id,
        r.title,
        nameOf(r.author),
        iso(r.at),
        iso(r.editedAt),
        r.text.trim(),
        r.images,
        r.links.join(' '),
        r.count,
        r.average === null ? null : fmt10(r.average),
        r.mine,
      ]
        .map(field)
        .join(';'),
    );
  return '﻿' + lines.join('\r\n') + '\r\n';
}

/** « Les amis du jeudi » → `les-amis-du-jeudi`: a room's name in a file name. */
const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** `slopesque-propositions-<salon>-<AAAA-MM-JJ>.csv` (the day as this device reads it). */
export function csvName(room: string, day: Date): string {
  const d = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, '0'));
  const name = slug(room);
  return `slopesque-propositions-${name ? `${name}-` : ''}${d[0]}-${d[1]}-${d[2]}.csv`;
}
