// The CSV export (openspec: add-proposals-app, « Export CSV »): its BOM, « ; », CRLF, one line per proposition, every
// text field quoted, a formula never run, every proposition's average and count, the file's name.
import type { ProposalExportRow } from '@slopesque/shared';
import { expect, test } from 'vitest';
import { CSV_COLUMNS, csvName, flatten, numberField, textField, toCsv } from './csv';

const row = (r: Partial<ProposalExportRow>): ProposalExportRow => ({
  id: 1,
  title: 'Des tapis',
  author: 'lea',
  at: Date.UTC(2026, 11, 6, 14, 2, 0),
  editedAt: null,
  text: 'Le feutre vert',
  imageCount: 0,
  links: [],
  count: 4,
  average: 6.4,
  mine: null,
  ...r,
});
const name = (id: string | null) => (id === 'lea' ? 'Léa' : 'un ancien joueur');

/** The records of a file as a spreadsheet reads them: split on CRLF, then on « ; » outside quotes (a quote doubled
 *  inside a quoted field stays one). */
function parse(text: string): string[][] {
  return text
    .replace(/^\uFEFF/, '')
    .split('\r\n')
    .filter(Boolean)
    .map(line => {
      const out: string[] = [];
      let cur = '',
        quoted = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i]!;
        if (quoted && c === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') quoted = !quoted;
        else if (c === ';' && !quoted) {
          out.push(cur);
          cur = '';
        } else cur += c;
      }
      expect(quoted, `unbalanced quotes in ${line}`).toBe(false);
      return [...out, cur];
    });
}

test('a text is flattened: line breaks and blank runs become « / », lines trimmed, tabs spaces', () => {
  expect(flatten('un\ndeux')).toBe('un / deux');
  expect(flatten('un\r\n\r\n\n  deux \t trois  \n\n')).toBe('un / deux   trois');
  expect(flatten('  \n ')).toBe('');
  expect(flatten('a\tb')).toBe('a b');
});

test('a text field is always quoted, its quotes doubled, nothing for nothing', () => {
  expect(textField('simple')).toBe('"simple"');
  expect(textField('a;b, c')).toBe('"a;b, c"');
  expect(textField('il dit "oui"')).toBe('"il dit ""oui"""');
  expect(textField('deux\nlignes')).toBe('"deux / lignes"');
  expect(textField(null)).toBe('');
  expect(textField('')).toBe('');
  expect(numberField(7)).toBe('7');
  expect(numberField(null)).toBe('');
});

test('a formula is neutralised before quoting, whatever its first sign', () => {
  for (const f of ['=1+1', '+1', '-2', '@SUM(A1)']) expect(textField(f)).toBe(`"'${f}"`);
  expect(textField('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
  expect(textField('\t=x')).toBe(`"'=x"`); // the tab goes, the sign is then first
  expect(textField('a=b')).toBe('"a=b"'); // only the first sign
});

test('the file: BOM, header, one CRLF line per proposition, texts quoted, numbers not, comma decimal', () => {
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
    '1;"Des tapis";"Léa";"2026-12-06T14:02:00.000Z";"2026-12-06T14:30:00.000Z";"Le feutre vert";0;"https://a.fr https://b.fr";4;6,4;8',
  );
  expect(lines[2]).toBe(`2;"'=cmd";"un ancien joueur";"2026-12-06T14:02:00.000Z";;"Le feutre vert";0;;0;;`);
  expect(lines).toHaveLength(4);
});

test('the user’s export: a multi-line text on one line', () => {
  const text = toCsv(
    [
      row({
        id: 731,
        title: 'Repas du soir ?',
        author: 'dev',
        at: Date.parse('2026-12-06T19:26:23.678Z'),
        text: 'En vrai celui du soir était mid non ?\n@DEV chrome \nContenu\navis\nfrommage\nBof\nDessert\nMid',
        count: 2,
        average: 2,
        mine: 0,
      }),
    ],
    () => 'Dev Edge',
  );
  expect(text.split('\r\n')[1]).toBe(
    '731;"Repas du soir ?";"Dev Edge";"2026-12-06T19:26:23.678Z";;"En vrai celui du soir était mid non ? / @DEV chrome / Contenu / avis / frommage / Bof / Dessert / Mid";0;;2;2;0',
  );
});

test('awkward fields: every record is one line of 11 fields when the quotes are honoured', () => {
  const text = toCsv(
    [
      row({ title: 'a;b, "c"', text: 'ligne 1;\n\n\n"ligne 2", =x\n\t@fin', links: ['https://x.fr/?a=1;b=2'] }),
      row({ id: 2, title: '@titre', text: '=SUM(1;2)\r\n-3', author: null }),
      row({ id: 3, title: '\n', text: '', average: null, count: 0 }),
    ],
    name,
  );
  const records = parse(text);
  expect(records).toHaveLength(4);
  for (const r of records) expect(r).toHaveLength(11);
  expect(text.slice(1).split('\r\n')).toHaveLength(5); // no raw line break inside a record
  expect(records[1]![1]).toBe('a;b, "c"');
  expect(records[1]![5]).toBe('ligne 1; / "ligne 2", =x / @fin');
  expect(records[1]![7]).toBe('https://x.fr/?a=1;b=2');
  expect(records[2]![1]).toBe("'@titre");
  expect(records[2]![5]).toBe("'=SUM(1;2) / -3");
});

test('the file name: the room, the day', () => {
  expect(csvName('Les amis du jeudi', new Date(2026, 11, 6))).toBe(
    'slopesque-propositions-les-amis-du-jeudi-2026-12-06.csv',
  );
  expect(csvName('Café  ☕ Léa’s', new Date(2026, 0, 9))).toBe('slopesque-propositions-cafe-lea-s-2026-01-09.csv');
  expect(csvName('', new Date(2026, 0, 9))).toBe('slopesque-propositions-2026-01-09.csv');
});
