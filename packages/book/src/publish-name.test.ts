import { describe, expect, it } from 'vitest';
import { foldName } from './name-fold.js';
import {
  checkPublishName,
  PUBLISH_NAME_MAX,
  PublishNameSchema,
  RESERVED_BOOK_NAMES,
  type PublishNameReason,
} from './publish-name.js';
import { FALLBACK_SLUG, retitle, SlugSchema, slugFromTitle } from './slug.js';

describe('foldName', () => {
  it.each([
    ['Pipo le petit nuage', 'pipo-le-petit-nuage'],
    ['  Été à Évreux  ', 'ete-a-evreux'],
    ['Cœur d’Œuf', 'coeur-d-oeuf'],
    ['Æsop', 'aesop'],
    ['Straße', 'strasse'],
    ["l'ours_blanc.v2", 'l-ours-blanc-v2'],
    ['a --- b', 'a-b'],
    ['--a--', 'a'],
    ['Ça va ? Oui !', 'ca-va-oui'],
    ['a/b\\c', 'abc'],
    ['日本語', ''],
    ['😀 rigolo', 'rigolo'],
    ['tab\tand\nnewline', 'tab-and-newline'],
    ['ÀÉÎÕÜ', 'aeiou'],
    ['x'.repeat(3), 'xxx'],
    ['', ''],
    ['---', ''],
  ])('%j → %j', (input, folded) => expect(foldName(input)).toBe(folded));
  it('is idempotent', () => {
    for (const s of ['Été 2026!', 'a  b', 'Œuvre.d’art']) expect(foldName(foldName(s))).toBe(foldName(s));
  });
});

describe('checkPublishName', () => {
  it.each<[string, string, PublishNameReason | null]>([
    ['Pipo le petit nuage', 'pipo-le-petit-nuage', null],
    ['abcd', 'abcd', null],
    ['abc', 'abc', 'too-short'],
    ['Été', 'ete', 'too-short'],
    ['', '', 'empty'],
    ['!!!', '', 'empty'],
    ['Admin', 'admin', 'reserved'],
    ['  EMBED ', 'embed', 'reserved'],
    ['Ma Petite Histoire', 'ma-petite-histoire', 'reserved'],
    ['LIVRES', 'livres', 'reserved'],
    ['livre-2', 'livre-2', null],
    ['a'.repeat(PUBLISH_NAME_MAX), 'a'.repeat(PUBLISH_NAME_MAX), null],
    ['a'.repeat(PUBLISH_NAME_MAX + 1), 'a'.repeat(PUBLISH_NAME_MAX + 1), 'too-long'],
    ['1234', '1234', null],
  ])('%j → %j (%s)', (input, name, reason) => {
    const r = checkPublishName(input);
    expect(r.name).toBe(name);
    if (reason === null) expect(r.ok).toBe(true);
    else expect(r).toEqual({ ok: false, name, reason });
  });
  it('refuses every reserved name, and only folded ones are listed', () => {
    for (const reserved of RESERVED_BOOK_NAMES) {
      expect(foldName(reserved)).toBe(reserved);
      expect(checkPublishName(reserved).ok).toBe(false);
    }
    expect(RESERVED_BOOK_NAMES).toContain('ma-petite-histoire');
    expect(new Set(RESERVED_BOOK_NAMES).size).toBe(RESERVED_BOOK_NAMES.length);
  });
  it('never has an underscore', () => {
    expect(checkPublishName('_a_b_c_d_').name).toBe('a-b-c-d');
  });
  it('is stored folded only', () => {
    expect(PublishNameSchema.safeParse('pipo-le-nuage').success).toBe(true);
    for (const bad of ['Pipo', 'pipo le nuage', 'abc', 'admin', '-pipo', 'pipo--nuage'])
      expect(PublishNameSchema.safeParse(bad).success).toBe(false);
  });
});

describe('slugFromTitle', () => {
  it('folds a title', () => {
    expect(slugFromTitle('Pipo, le petit nuage !')).toBe('pipo-le-petit-nuage');
  });
  it('has a fallback when nothing is left', () => {
    expect(slugFromTitle('???')).toBe(FALLBACK_SLUG);
  });
  it('is cut at 60 without a dash at the end', () => {
    const slug = slugFromTitle(`${'a'.repeat(59)} bbb`);
    expect(slug).toBe('a'.repeat(59));
    expect(SlugSchema.safeParse(slug).success).toBe(true);
  });
  it('always passes the schema', () => {
    for (const t of ['Été', 'x', 'a'.repeat(200), '日本', "L'œuf"])
      expect(SlugSchema.safeParse(slugFromTitle(t)).success).toBe(true);
  });
  it('refuses what is not a slug', () => {
    for (const bad of ['', 'A', 'a b', '-a', 'a-', 'a--b', 'a'.repeat(61)])
      expect(SlugSchema.safeParse(bad).success).toBe(false);
  });
});

describe('retitle', () => {
  it('the slug follows the title while it is the old title’s; one chosen stays', () => {
    expect(retitle({ title: 'Le lac', slug: 'le-lac' }, 'Le grand lac')).toEqual({
      title: 'Le grand lac',
      slug: 'le-grand-lac',
    });
    expect(retitle({ title: 'Le lac', slug: 'mon-lac' }, 'Le grand lac')).toEqual({
      title: 'Le grand lac',
      slug: 'mon-lac',
    });
  });
});
