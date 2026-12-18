// The rich text layer's operations (spec draw-app « Calque texte riche dans le document », « Convertir un texte »):
// write it (locked too), size its box (a gesture's scale folded), lay its picture, and turn a plain text into a rich
// one and back, what a plain text cannot hold said first.
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { localBounds } from '../geometry/bounds.js';
import { makeRich, makeText } from '../layers.js';
import { richBlobs, richOfLines } from '../rich-text.js';
import { blank, blob, plus } from '../test-support.js';
import type { DrawDocument, RichDoc, RichLayer, RichMark, RichNode, TextLayer } from '../types.js';
import { setTransform } from './layers.js';
import { editRich, plainLoses, resizeRich, setRichPicture, toPlain, toRich } from './rich.js';

const PT = 300 / 72;
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });
const EMPTY: RichDoc = richOfLines([]);
const withRich = (doc = blank()) =>
  plus(doc, makeRich(doc, { w: 400, h: 300, doc: EMPTY, valign: 'top' }, { x: 300, y: 200 }));
const rich = (d: DrawDocument) => d.layers.at(-1) as RichLayer;
const text = (d: DrawDocument) => d.layers.at(-1) as TextLayer;

describe('editRich, resizeRich, setRichPicture', () => {
  it('writes its text, alignment and fitting — locked too —, the same document when nothing changes', () => {
    const d = withRich();
    const id = rich(d).id;
    const doc = richOfLines([
      {
        text: 'Il était une fois',
        style: { font: 'lora', size: 14, colour: '#112233', bold: false, italic: false },
        align: 'left',
        leading: null,
      },
    ]);
    const locked = { ...d, layers: d.layers.map(l => ({ ...l, locked: true })) };
    const e = editRich(locked, id, { doc, valign: 'bottom', fit: { on: false, scale: 3 } });
    expect(rich(e)).toMatchObject({ doc, valign: 'bottom', fit: { on: false, scale: 1 } });
    expect(editRich(e, id, { doc, valign: 'bottom' })).toBe(e);
    expect(editRich(e, id, { fit: { on: true, scale: Number.NaN } })).toBe(e);
    expect(editRich(e, 'nope', { valign: 'top' })).toBe(e);
    valid(e);
  });

  it('brings the records of the pictures its text names, those the document has not', () => {
    const d = withRich();
    const id = rich(d).id;
    const asset = { mime: 'image/webp', w: 10, h: 10, bytes: 5 };
    const media = { kind: 'image', ref: blob('e'), size: 'm', align: 'center', caption: null };
    const doc: RichDoc = { v: 1, dialect: 'book', content: [{ type: 'media', attrs: media }] };
    const e = editRich(d, id, { doc, assets: { [blob('e')]: asset, [blob('f')]: asset } });
    expect(Object.keys(e.assets)).toEqual([blob('e')]);
    valid(e);
  });

  it('sizes its box (a locked one stays) and folds a gesture’s scale into it, its text never scaled', () => {
    const d = withRich();
    const id = rich(d).id;
    expect(rich(resizeRich(d, id, { w: 200, h: 100 }))).toMatchObject({ w: 200, h: 100 });
    expect(resizeRich(d, id, { w: 0, h: 100 })).toBe(d);
    expect(resizeRich(d, id, { w: 400, h: 300 })).toBe(d);
    const locked = { ...d, layers: d.layers.map(l => ({ ...l, locked: true })) };
    expect(resizeRich(locked, id, { w: 1, h: 1 })).toBe(locked);
    const scaled = setTransform(d, id, { scaleX: 2, scaleY: 0.5 });
    expect(rich(scaled)).toMatchObject({ w: 800, h: 150, t: { scaleX: 1, scaleY: 1 } });
  });

  it('lays its picture with its record and its key; the same picture: the same document', () => {
    const d = withRich();
    const id = rich(d).id;
    const asset = { mime: 'image/webp', w: 400, h: 300, bytes: 1234 };
    const p = setRichPicture(d, id, { id: blob('a'), asset }, 'key-1');
    expect(rich(p)).toMatchObject({ picture: blob('a'), pictureKey: 'key-1' });
    expect(p.assets[blob('a')]).toEqual(asset);
    valid(p);
    expect(setRichPicture(p, id, { id: blob('a'), asset }, 'key-1')).toBe(p);
    expect(rich(setRichPicture(p, id, null, null))).toMatchObject({ picture: null, pictureKey: null });
  });

  it('the blobs its text’s pictures name, each once', () => {
    const doc: RichDoc = {
      v: 1,
      dialect: 'book',
      content: [
        { type: 'media', attrs: { kind: 'image', ref: blob('b'), size: 'm', align: 'center', caption: null } },
        { type: 'media', attrs: { kind: 'image', ref: blob('b'), size: 's', align: 'left', caption: null } },
        { type: 'media', attrs: { kind: 'image', ref: 'not-a-blob', size: 's', align: 'left', caption: null } },
      ],
    };
    expect(richBlobs(doc)).toEqual([blob('b')]);
  });
});

describe('toRich, toPlain', () => {
  const twoLines = (d: DrawDocument) =>
    plus(d, {
      ...makeText(
        d,
        { text: 'Il était\nune fois', font: 'lora', size: 48, weight: 700, italic: true, align: 'center' },
        { x: 500, y: 400 },
      ),
      fill: '#ff0000cc',
    });

  it('a plain text becomes a rich one in its place: a paragraph per line in its font, size (pt) and colour', () => {
    const d = twoLines(blank());
    const t = text(d);
    const r = toRich(d, t.id, { pxPerPt: PT });
    const l = rich(r);
    const box = localBounds(t, undefined)!;
    expect(l).toMatchObject({ id: t.id, name: t.name, kind: 'rich', valign: 'top', motion: null, picture: null });
    expect(l.t).toEqual({ ...t.t, scaleX: 1, scaleY: 1 });
    // a hair larger: the host's text may measure wider, its lines taller
    expect(l.w).toBeCloseTo(box.w * 1.05);
    expect(l.h).toBeCloseTo(box.h * 1.05);
    // as tall as the host's lines: two lines of 1.5 font sizes and a gap of 0.5 between them
    const roomy = rich(toRich(d, t.id, { pxPerPt: PT, room: n => n * 1.5 + (n - 1) * 0.5 }));
    expect(roomy.h).toBeCloseTo(Math.max(box.h, t.size * 3.5) * 1.05);
    // its transparency kept
    const style = { color: '#ff0000cc', font: { kind: 'builtin', key: 'lora' }, size: 11.52 };
    expect(l.doc).toEqual({
      v: 1,
      dialect: 'book',
      content: ['Il était', 'une fois'].map(s => ({
        type: 'paragraph',
        attrs: { align: 'center', leading: null },
        content: [
          { type: 'text', text: s, marks: [{ type: 'bold' }, { type: 'italic' }, { type: 'textStyle', attrs: style }] },
        ],
      })),
    });
    expect(plainLoses(l)).toBe(false);
    valid(r);
  });

  it('back to a plain text: its lines in the first run’s style, its transparency kept; nothing lost', () => {
    const d = twoLines(blank());
    const t = text(d);
    const made = toRich(d, t.id, { pxPerPt: PT });
    const back = text(toPlain(made, t.id, { pxPerPt: PT }));
    // a text box of the rich text's box: its lines wrap there as they did
    expect(back.box).toEqual({ w: rich(made).w, h: rich(made).h, valign: 'top' });
    expect(back.t).toEqual(rich(made).t);
    expect(back).toMatchObject({
      text: t.text,
      font: 'lora',
      weight: 700,
      italic: true,
      align: 'center',
      fill: '#ff0000cc',
    });
    expect(back.size).toBeCloseTo(48, 1);
    expect(back.lineHeight).toBe(1.16);
  });

  it('a text box made rich: its box the rich box, its place in it the same; and back', () => {
    const d = blank();
    const style = { text: 'Il était', font: 'lora', size: 40, weight: 400, italic: false, align: 'left' } as const;
    const t = makeText(d, style, { x: 100, y: 80 }, { w: 300, h: 120, valign: 'bottom' });
    const made = rich(toRich(plus(d, t), t.id, { pxPerPt: 2 }));
    expect(made).toMatchObject({ w: 300, h: 120, valign: 'bottom', t: { x: 100, y: 80 } });
    expect(text(toPlain(plus(d, made), t.id, { pxPerPt: 2 })).box).toEqual({ w: 300, h: 120, valign: 'bottom' });
  });

  it('a scaled text keeps its size on the page; a book’s font kept; a locked text stays', () => {
    const d = blank();
    const made = makeText(
      d,
      { text: 'Bonjour', font: 'book:Ma Police', size: 20, weight: 400, italic: false, align: 'left' },
      { x: 0, y: 0 },
    );
    const t = { ...made, t: { ...made.t, scaleX: 2, scaleY: 2 } };
    const doc = plus(d, t);
    const l = rich(toRich(doc, t.id, { pxPerPt: 1 }));
    expect(l.doc.content[0].content?.[0].marks?.at(-1)).toEqual({
      type: 'textStyle',
      attrs: { color: t.fill.slice(0, 7), font: { kind: 'book', family: 'Ma Police' }, size: 40 },
    });
    expect(text(toPlain(toRich(doc, t.id, { pxPerPt: 1 }), t.id, { pxPerPt: 1 })).font).toBe('book:Ma Police');
    const locked = { ...doc, layers: doc.layers.map(x => ({ ...x, locked: true })) };
    expect(toRich(locked, t.id, { pxPerPt: 1 })).toBe(locked);
  });

  it('says what a plain text would lose: several styles, a heading, a list, a picture, an underline', () => {
    const d = withRich();
    const at = (doc: RichDoc) => ({ ...rich(d), doc });
    const run = (s: string, marks: RichMark[] = []): RichNode => ({ type: 'text', text: s, marks });
    const para = (...content: RichNode[]): RichNode => ({
      type: 'paragraph',
      attrs: { align: null, leading: null },
      content,
    });
    const doc = (...content: RichNode[]): RichDoc => ({ v: 1, dialect: 'book', content });
    expect(plainLoses(at(doc(para(run('a')), para(run('b')))))).toBe(false);
    expect(plainLoses(at(doc(para(run('a'), run('b', [{ type: 'bold' }])))))).toBe(true);
    expect(plainLoses(at(doc(para(run('a', [{ type: 'underline' }])))))).toBe(true);
    // a colour with its transparency is held; one a plain text cannot read is lost
    const coloured = (color: string) => [{ type: 'textStyle', attrs: { color, font: null, size: null } }];
    expect(plainLoses(at(doc(para(run('a', coloured('#11223380'))))))).toBe(false);
    expect(plainLoses(at(doc(para(run('a', coloured('rgb(1,2,3)'))))))).toBe(true);
    expect(
      plainLoses(at(doc({ type: 'heading', attrs: { align: null, leading: null, level: 1 }, content: [run('a')] }))),
    ).toBe(true);
    expect(
      plainLoses(at(doc({ type: 'bulletList', content: [{ type: 'listItem', content: [para(run('a'))] }] }))),
    ).toBe(true);
    expect(
      plainLoses(
        at(doc({ type: 'media', attrs: { kind: 'image', ref: blob('c'), size: 'm', align: 'center', caption: null } })),
      ),
    ).toBe(true);
    const list = at(
      doc({
        type: 'bulletList',
        content: [
          { type: 'listItem', content: [para(run('un'))] },
          { type: 'listItem', content: [para(run('deux'))] },
        ],
      }),
    );
    const p = toPlain(plus(blank(), list), list.id, {
      pxPerPt: 1,
      base: { font: 'nunito', size: 30, colour: '#00ff00', bold: false, italic: false },
    });
    expect(text(p)).toMatchObject({ text: 'un\ndeux', font: 'nunito', size: 30, fill: '#00ff00ff', align: 'left' });
    const seeThrough = at(doc(para(run('a', coloured('#11223380')))));
    expect(text(toPlain(plus(blank(), seeThrough), seeThrough.id, { pxPerPt: 1 })).fill).toBe('#11223380');
  });
});
