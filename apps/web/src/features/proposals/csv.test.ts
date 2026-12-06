// The CSV export (openspec: add-proposals-app, « Export CSV »): its BOM, « ; », CRLF, RFC 4180 quotes, a formula never
// run, every proposition's average and count, the file's name.
import type { ProposalExportRow } from '@slopesque/shared';
import { expect, test } from 'vitest';
import { CSV_COLUMNS, csvName, field, toCsv } from './csv';

const row = (r: Partial<ProposalExportRow>): ProposalExportRow => ({
  id: 1,
  title: 'Des tapis',
  author: 'lea',
  at: Date.UTC(2026, 11, 6, 14, 2, 0),
  editedAt: null,
  text: 'Le feutre vert',
  images: 0,
  links: [],
  count: 4,
  average: 6.4,
  mine: null,
  ...r,
});
const name = (id: string | null) => (id === 'lea' ? 'Léa' : 'un ancien joueur');

test('a field is quoted when it holds a separator, a quote or a line break', () => {
  expect(field('simple')).toBe('simple');
  expect(field('a;b')).toBe('"a;b"');
  expect(field('il dit "oui"')).toBe('"il dit ""oui"""');
  expect(field('deux\nlignes')).toBe('"deux\nlignes"');
  expect(field(null)).toBe('');
  expect(field(7)).toBe('7');
});

test('a formula is neutralised, whatever its first sign', () => {
  for (const f of ['=1+1', '+1', '-2', '@SUM(A1)', '\tx', '\rx'])
    expect(field(f).replace(/^"/, '').startsWith("'")).toBe(true);
  expect(field('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  expect(field('a=b')).toBe('a=b'); // only the first sign
});

test('the file: BOM, header, one CRLF line per proposition, every average, mine where I rated', () => {
  const text = toCsv(
    [
      row({ mine: 8, links: ['https://a.fr', 'https://b.fr'], editedAt: Date.UTC(2026, 11, 6, 14, 30, 0) }),
      row({ id: 2, author: null, title: '=cmd', average: null, count: 0 }),
    ],
    name,
  );
  expect(text.startsWith('﻿')).toBe(true);
  const lines = text.slice(1).split('\r\n');
  expect(lines.at(-1)).toBe('');
  expect(lines[0]).toBe(CSV_COLUMNS.join(';'));
  expect(lines[1]).toBe(
    '1;Des tapis;Léa;2026-12-06T14:02:00.000Z;2026-12-06T14:30:00.000Z;Le feutre vert;0;https://a.fr https://b.fr;4;6,4;8',
  );
  expect(lines[2]).toBe("2;'=cmd;un ancien joueur;2026-12-06T14:02:00.000Z;;Le feutre vert;0;;0;;");
  expect(lines).toHaveLength(4);
});

test('the file name: the room, the day', () => {
  expect(csvName('Les amis du jeudi', new Date(2026, 11, 6))).toBe(
    'slopesque-propositions-les-amis-du-jeudi-2026-12-06.csv',
  );
  expect(csvName('Café  ☕ Léa’s', new Date(2026, 0, 9))).toBe('slopesque-propositions-cafe-lea-s-2026-01-09.csv');
  expect(csvName('', new Date(2026, 0, 9))).toBe('slopesque-propositions-2026-01-09.csv');
});
