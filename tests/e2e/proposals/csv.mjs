// The CSV: downloaded by Hugo, parsed (RFC 4180, « ; », BOM, CRLF): the header, a row per proposition with its
// average and its count whether he rated it or not (decision 11), his own rating in « mon avis /10 ».
import fs from 'node:fs';
import { check, until } from '../lib.mjs';
import { P1 } from './write.mjs';
import { P2V2 } from './change.mjs';
import { pane } from './setup.mjs';

/** The rows of a CSV text: fields split on semicolons, quotes doubled, line breaks inside quotes kept. */
export function parse(csvText) {
  const rows = [[]];
  let field = '',
    quoted = false;
  const s = csvText.replace(/^\uFEFF/, '');
  const endField = () => {
    rows.at(-1).push(field);
    field = '';
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ';') endField();
    else if (c === '\r' && s[i + 1] === '\n') {
      endField();
      rows.push([]);
      i++;
    } else field += c;
  }
  if (field || rows.at(-1).length) rows.at(-1).push(field);
  return rows.filter(r => r.length);
}

export async function csv({ h }) {
  const [download] = await Promise.all([
    h.page.waitForEvent('download'),
    pane(h.frame).getByRole('button', { name: /CSV/ }).click(),
  ]);
  const day = new Date();
  const ymd = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  check(
    download.suggestedFilename() === `slopesque-propositions-propositions-e2e-${ymd}.csv`,
    `proposals: the file is named slopesque-propositions-<salon>-<date>.csv (${download.suggestedFilename()})`,
  );
  const file = await download.path();
  const raw = fs.readFileSync(file, 'utf8');
  check(raw.startsWith('﻿') && raw.includes('\r\n'), 'proposals: UTF-8 with its BOM, CRLF lines');
  const [header, ...rows] = parse(raw);
  check(
    raw.slice(1).split('\r\n').length === rows.length + 2 && rows.every(r => !/[\r\n]/.test(r[5] ?? '')),
    'proposals: one line per proposition, its text on one line',
  );
  check(
    header.join(';') === 'id;titre;auteur;publiée le;modifiée le;texte;images;liens;avis;moyenne /10;mon avis /10',
    `proposals: the header (${header.join(';')})`,
  );
  check(rows.length === 2, `proposals: a row per proposition (${rows.length})`);
  const col = Object.fromEntries(header.map((n, i) => [n, i]));
  const p1 = rows.find(r => r[col.titre] === P1),
    p2 = rows.find(r => r[col.titre] === P2V2);
  check(Boolean(p1 && p2), 'proposals: both titles, the edited one under its new title');
  check(p1?.[col.auteur] === 'Léa' && p1[col.texte].includes('feutre vert'), 'proposals: author and plain text');
  check(/^\d{4}-\d\d-\d\dT/.test(p1?.[col['publiée le']] ?? ''), 'proposals: ISO dates');
  check(
    p1?.[col['modifiée le']] === '' && /^\d{4}-/.test(p2?.[col['modifiée le']] ?? ''),
    'proposals: « modifiée le » only on the edited one',
  );
  // P1: Hugo 7, Léa 9; P2: Léa 3 then 6 (the late rating), Hugo did not rate it
  check(
    p1?.[col.avis] === '2' && p1[col['moyenne /10']] === '8' && p1[col['mon avis /10']] === '7',
    `proposals: P1: 2 avis, average 8, mine 7 (${p1?.join(' | ')})`,
  );
  check(
    p2?.[col.avis] === '1' && p2[col['moyenne /10']] === '6' && p2[col['mon avis /10']] === '',
    `proposals: P2, not rated by Hugo: still 1 avis and its average 6, mine empty (${p2?.join(' | ')})`,
  );
  check(
    await until(
      async () => (await h.frame.locator('.toast-text', { hasText: '2 propositions exportées (CSV)' }).count()) > 0,
    ),
    'proposals: the toast « 2 propositions exportées (CSV) »',
  );
}
