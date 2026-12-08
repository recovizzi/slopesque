import { emptyDoc, type RichDoc } from '@slopesque/shared';
import { describe, expect, it } from 'vitest';
import {
  blockReason,
  counter,
  emptyDraft,
  isBlank,
  mediaPicture,
  minutesLeft,
  sameDoc,
  sizeOptions,
  thumbOf,
} from './model';

const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const p = (text: string) => ({
  type: 'paragraph' as const,
  attrs: { align: null },
  content: [{ type: 'text' as const, text, marks: [] }],
});
const media = (kind: 'image' | 'sticker') =>
  ({ type: 'media', attrs: { kind, ref: PIC, gif: null, size: 'm', align: 'left', caption: null } }) as const;

describe('counter', () => {
  it('is quiet up to 8 999, warns from 9 000, is over past 10 000', () => {
    expect(counter(0)).toEqual({ tone: 'quiet', text: '0 caractère' });
    expect(counter(1724).tone).toBe('quiet');
    expect(counter(1724).text).toMatch(/^1.724 caractères$/);
    expect(counter(9000).tone).toBe('warn');
    expect(counter(9640).text).toMatch(/^9.640 \/ 10.000$/);
    expect(counter(10_000).tone).toBe('warn');
    expect(counter(10_001).tone).toBe('over');
  });
});

describe('the draft', () => {
  it('is blank without title, text nor media', () => {
    expect(isBlank(emptyDraft())).toBe(true);
    expect(isBlank({ doc: { ...emptyDoc(), title: 'x' }, pictures: {} })).toBe(false);
    expect(isBlank({ doc: { v: 1, title: '', content: [media('image')] }, pictures: {} })).toBe(false);
  });
});

describe('sizes', () => {
  it('offers three sizes for a picture, two for a sticker', () => {
    expect(sizeOptions('image').map(o => o.label)).toEqual(['Petite', 'Moyenne', 'Pleine largeur']);
    expect(sizeOptions('sticker').map(o => o.label)).toEqual(['Petit', 'Grand']);
  });
});

describe('the card', () => {
  const doc: RichDoc = {
    v: 1,
    title: 'T',
    content: [media('image'), p('a'), { type: 'horizontalRule' }, p('b'), p('c'), p('d'), p('e')],
  };
  it('takes the first media as its thumbnail, none when gone', () => {
    const pic = { src: 'https://x/m', full: null, w: 1, h: 1, animated: true };
    expect(thumbOf({ doc, pictures: { [PIC]: pic } })).toEqual({ src: 'https://x/m', moving: true });
    expect(thumbOf({ doc, pictures: { [PIC]: null } })).toBeNull();
    expect(thumbOf({ doc: emptyDoc(), pictures: {} })).toBeNull();
  });
});

describe('mediaPicture', () => {
  const attrs = (o: object) =>
    ({ kind: 'image', ref: PIC, gif: null, size: 'm', align: 'left', caption: null, ...o }) as const;
  it('an image by the document’s pictures: its large version when the server has one', () => {
    const pic = { src: 'https://x/m', full: 'https://x/m/full', w: 800, h: 600, animated: false };
    expect(mediaPicture(attrs({}), { [PIC]: pic })).toEqual({
      src: 'https://x/m',
      large: 'https://x/m/full',
      w: 800,
      h: 600,
      animated: false,
      provider: false,
      original: null,
    });
    expect(mediaPicture(attrs({}), { [PIC]: { ...pic, full: null } })?.large).toBe('https://x/m');
  });
  it('a GIF by its provider’s link; gone or unknown: none', () => {
    const gif = {
      id: 'g',
      provider: 'GIPHY',
      url: 'https://g/x.webp',
      w: 200,
      h: 100,
      title: 'x',
      original: 'https://g/x.gif',
    };
    expect(mediaPicture(attrs({ kind: 'gif', ref: null, gif }), {})).toMatchObject({
      src: gif.url,
      w: 200,
      animated: true,
      provider: true,
      original: gif.original,
    });
    expect(mediaPicture(attrs({ kind: 'gif', ref: null }), {})).toBeNull();
    expect(mediaPicture(attrs({}), { [PIC]: null })).toBeNull();
    expect(mediaPicture(attrs({ ref: null }), {})).toBeNull();
  });
});

describe('minutesLeft', () => {
  it('counts whole minutes up', () => {
    expect(minutesLeft(10 * 60_000, 0)).toBe(10);
    expect(minutesLeft(60_001, 0)).toBe(2);
    expect(minutesLeft(1, 0)).toBe(1);
    expect(minutesLeft(0, 0)).toBe(0);
  });
});

describe('blockReason', () => {
  const ok = { uploading: false, online: true, title: 'optional' as const, titleMissing: 'Donne un titre.' };
  it('says why the document cannot go', () => {
    expect(blockReason(emptyDraft(), ok)).toBe('Le document est vide.');
    const d = { doc: { v: 1 as const, title: 'T', content: [p('a')] }, pictures: {} };
    expect(blockReason(d, ok)).toBeNull();
    expect(blockReason(d, { ...ok, uploading: true })).toMatch(/en cours d’envoi/);
    expect(blockReason(d, { ...ok, online: false })).toBe('Pas de connexion au serveur.');
    expect(blockReason({ ...d, doc: { ...d.doc, content: [p('x'.repeat(10_001))] } }, ok)).toMatch(/^Le texte dépasse/);
  });
  it('a required title: its reason first while it is empty (spaces too), then the rest', () => {
    const required = { ...ok, title: 'required' as const };
    const body = (title: string) => ({ doc: { v: 1 as const, title, content: [p('a')] }, pictures: {} });
    expect(blockReason(emptyDraft(), required)).toBe('Donne un titre.');
    expect(blockReason(body('  '), required)).toBe('Donne un titre.');
    expect(blockReason(body(''), ok)).toBeNull();
    expect(blockReason(body('Idée'), required)).toBeNull();
    expect(blockReason(body('Idée'), { ...required, online: false })).toBe('Pas de connexion au serveur.');
  });
});

describe('sameDoc', () => {
  it('compares documents by their content', () => {
    expect(sameDoc({ ...emptyDoc(), content: [p('a')] }, { ...emptyDoc(), content: [p('a')] })).toBe(true);
    expect(sameDoc({ ...emptyDoc(), content: [p('a')] }, { ...emptyDoc(), content: [p('b')] })).toBe(false);
  });
});
