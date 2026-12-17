// A book's text rendered by React (openspec: add-book-app, « Boîte d'écriture », T-157, T-158b): read only, in its
// box (`.rt-box`: its size, the text's place in it, the book's look) at the fitting's scale — the same elements, classes
// and styles the writing box (DocBox, Tiptap) makes, so its picture is what was written: paragraphs and headings
// (`h1` / `h2.rt-h`, their alignment, justified too, and spacing; an empty line keeps its height), quotes, lists,
// separators, runs (bold, italic, underline, strike, their colour, font and size, their highlight) and the book's
// pictures (by their fingerprint, at the address the host gives). The bundled fonts it uses are loaded as it shows; a
// book's own font is its host's to declare. Never HTML.
import { Fragment, type ReactNode } from 'react';
import {
  bookDocFonts,
  type BookBlock,
  type BookDoc,
  type BookInline,
  type BookLineAttrs,
  type BookMediaAttrs,
  type BookTextStyle,
  type DocPicture,
  type FontKey,
} from '@slopesque/shared';
import { cls, cssVars, Icon } from '../../../design';
import { familyOf, useFonts } from '../fonts';
import { goneLabel } from '../model';
import { boxStyle, lineSizeCss, sizeCss, type BookLook, type BoxGeometry } from './book-look';
import { frameVars } from './DocFigure';

export interface BookDocViewProps {
  doc: BookDoc;
  /** The pictures its media show, by fingerprint (null: gone). */
  pictures: Readonly<Record<string, DocPicture | null>>;
  look: BookLook;
  box: BoxGeometry;
  /** The fitting's scale (the layer's `fit.scale`); 1 by default. */
  scale?: number;
  className?: string;
}

const runStyle = (s: BookTextStyle) => ({
  ...(s.color && { color: s.color }),
  ...(s.font && { fontFamily: familyOf(s.font) }),
  ...(s.size && { fontSize: sizeCss(s.size) }),
});

function Runs({ xs }: { xs: readonly BookInline[] }) {
  const out = xs.map((x, i) => {
    if (x.type === 'hardBreak') return <br key={i} />;
    let n: ReactNode = x.text;
    for (const m of x.marks)
      if (m.type === 'bold') n = <strong>{n}</strong>;
      else if (m.type === 'italic') n = <em>{n}</em>;
      else if (m.type === 'underline') n = <u>{n}</u>;
      else if (m.type === 'strike') n = <s>{n}</s>;
      else if (m.type === 'textStyle') n = <span style={runStyle(m.attrs)}>{n}</span>;
      else if (m.type === 'highlight')
        n = (
          <mark className="rt-hl" style={{ backgroundColor: m.attrs.color }}>
            {n}
          </mark>
        );
    return <Fragment key={i}>{n}</Fragment>;
  });
  // an empty line, or one ending on a break, keeps a line's height (as the editor's trailing break)
  return xs.length === 0 || xs.at(-1)?.type === 'hardBreak' ? [...out, <br key="end" />] : out;
}

/** A run's own size (points; null: the document's). */
function runSize(marks: Extract<BookInline, { type: 'text' }>['marks']): number | null {
  for (const m of marks) if (m.type === 'textStyle') return m.attrs.size;
  return null;
}

const lineClass = (a: BookLineAttrs) => cls(a.align && a.align !== 'left' && `align-${a.align}`) || undefined;

/** A line's spacing, and its size when every run says a smaller one (`lineSizeCss`). */
function lineStyle(a: BookLineAttrs, xs: readonly BookInline[], level: 1 | 2 | null = null) {
  const size = lineSizeCss(
    xs.flatMap(x => (x.type === 'text' ? [runSize(x.marks)] : [])),
    level,
  );
  const style = { ...(a.leading && { lineHeight: a.leading }), ...(size !== null && { fontSize: size }) };
  return Object.keys(style).length ? style : undefined;
}

function Block({ b }: { b: BookBlock }) {
  const inner = (xs: BookBlock[]) => xs.map((x, i) => <Block key={i} b={x} />);
  switch (b.type) {
    case 'paragraph':
      return (
        <p className={cls('rt-p', lineClass(b.attrs))} style={lineStyle(b.attrs, b.content)}>
          <Runs xs={b.content} />
        </p>
      );
    case 'heading': {
      const H = b.attrs.level === 1 ? 'h1' : 'h2';
      return (
        <H className={cls('rt-h', lineClass(b.attrs))} style={lineStyle(b.attrs, b.content, b.attrs.level)}>
          <Runs xs={b.content} />
        </H>
      );
    }
    case 'blockquote':
      return <blockquote className="rt-quote">{inner(b.content)}</blockquote>;
    case 'bulletList':
    case 'orderedList': {
      const items = b.content.map((it, i) => <li key={i}>{inner(it.content)}</li>);
      return b.type === 'bulletList' ? (
        <ul className="rt-ul">{items}</ul>
      ) : (
        <ol className="rt-ol" start={b.attrs.start}>
          {items}
        </ol>
      );
    }
    case 'horizontalRule':
      return <hr className="rt-hr" />;
  }
}

function Picture({ a, picture }: { a: BookMediaAttrs; picture: DocPicture | null }) {
  return (
    <figure className={cls('rt-media', 'is-image', `size-${a.size}`, `align-${a.align}`)}>
      <div className="rt-media-frame" style={frameVars({ ...a, gif: null }, picture?.w ?? 0, picture?.h ?? 0)}>
        <span className="rt-media-box">
          {picture ? (
            <img src={picture.src} alt={a.caption ?? 'Image'} draggable={false} />
          ) : (
            <span className="rt-media-gone">
              <Icon name="imageOff" />
              {goneLabel('image')}
            </span>
          )}
        </span>
        {a.caption && <figcaption className="rt-caption">{a.caption}</figcaption>}
      </div>
    </figure>
  );
}

export function BookDocView({ doc, pictures, look, box, scale = 1, className }: BookDocViewProps) {
  const keys = [look.font, ...bookDocFonts(doc)].flatMap((f): FontKey[] => (f.kind === 'builtin' ? [f.key] : []));
  useFonts([...new Set(keys)]);
  return (
    <div className={cls('rt-box', `is-${box.valign}`, className)} style={boxStyle(box, look)}>
      <div className="rt-doc rt-book" style={cssVars({ 'book-scale': scale })}>
        {doc.content.map((b, i) =>
          b.type === 'media' ? (
            <Picture key={i} a={b.attrs} picture={pictures[b.attrs.ref] ?? null} />
          ) : (
            <Block key={i} b={b} />
          ),
        )}
      </div>
    </div>
  );
}
