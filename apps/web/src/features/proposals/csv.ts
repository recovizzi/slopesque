// The CSV export (openspec: add-proposals-app, « Export CSV »): UTF-8 with its BOM, « ; » between the fields, CRLF, one
// line per proposition (its text flattened, « / » for a line break), every text field always quoted (RFC 4180, quotes
// doubled), the numbers not, a field that begins with `=`, `+`, `-` or `@` (or a tab or a return) prefixed with `'` — a spreadsheet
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

/** A text on one line: tabs as spaces, each line trimmed, the empty ones dropped (a run of blank lines is one break),
 *  the lines joined by « / ». */
export function flatten(text: string): string {
  return text
    .replaceAll('\t', ' ')
    .split(/\r\n|[\r\n\u2028\u2029]/)
    .map(l => l.trim())
    .filter(Boolean)
    .join(' / ');
}

/** One text field: flattened (no record ever holds a raw line break), a formula's first sign neutralised, then always
 *  quoted, its quotes doubled. Nothing (null or empty): an empty field. */
export function textField(v: string | null): string {
  const flat = v === null ? '' : flatten(v);
  if (!flat) return '';
  const s = /^[=+\-@]/.test(flat) ? `'${flat}` : flat;
  return `"${s.replaceAll('"', '""')}"`;
}

/** A number's field, as it is (null: empty). */
export const numberField = (v: number | string | null) => (v === null ? '' : String(v));

const iso = (at: number | null) => (at === null ? null : new Date(at).toISOString());

/** The file's text: the header, then a line per proposition in the order given (the most recent first). `nameOf`
 *  gives an author's name (an account's id; null: a former player). */
export function toCsv(rows: readonly ProposalExportRow[], nameOf: (author: string | null) => string): string {
  const lines = [CSV_COLUMNS.join(';')];
  for (const r of rows)
    lines.push(
      [
        numberField(r.id),
        textField(r.title),
        textField(nameOf(r.author)),
        textField(iso(r.at)),
        textField(iso(r.editedAt)),
        textField(r.text),
        numberField(r.images),
        textField(r.links.join(' ')),
        numberField(r.count),
        numberField(r.average === null ? null : fmt10(r.average)),
        numberField(r.mine),
      ].join(';'),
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
