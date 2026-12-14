// A Texte riche document rendered by React (openspec: add-richtext-app, design decision 8), the same in the reader,
// the preview and the chat's card (its first blocks): its title, its blocks — paragraphs, headings (Titre 1 and 2 under
// the title: h2 and h3; their alignment), quotes, lists, checkboxes (read only: the author's), code, separators — and its media (a
// figure: DocFigure.tsx) and its tables (DocTable.tsx: they scroll sideways in their frame). The
// stylesheet (doc.css, `.rt-doc`) is the editor's too, so the preview is what the editor shows. The bundled fonts its
// runs use are loaded as it shows (fonts.ts). Never HTML.
import { docFonts, docMedia, type DocAlign, type DocBlock, type DocRootBlock, type RichDoc } from '@slopesque/shared';
import { Checkbox, cls, RichText } from '../../../design';
import { useFonts } from '../fonts';
import { Figure, type Pictures } from './DocFigure';
import { DocInlines, type DocContext } from './DocInline';
import { DocTable } from './DocTable';

interface Props {
  doc: RichDoc;
  pictures: Pictures;
  c: DocContext;
  /** Only these blocks (the card's first lines); its title not shown. */
  only?: DocRootBlock[];
  className?: string;
}

/** A line's alignment class (none: left, the default). */
const aligned = (a: DocAlign | null | undefined) => a && a !== 'left' && `align-${a}`;

function Block({ b, c, pictures }: { b: DocBlock; c: DocContext; pictures: Pictures }) {
  const inner = (xs: DocBlock[]) => xs.map((x, i) => <Block key={i} b={x} c={c} pictures={pictures} />);
  switch (b.type) {
    case 'paragraph':
      return (
        <p className={cls('rt-p', aligned(b.attrs.align))}>
          <DocInlines content={b.content} c={c} />
        </p>
      );
    case 'heading':
      return b.attrs.level === 1 ? (
        <h2 className={cls('rt-h1', aligned(b.attrs.align))}>
          <DocInlines content={b.content} c={c} />
        </h2>
      ) : (
        <h3 className={cls('rt-h2', aligned(b.attrs.align))}>
          <DocInlines content={b.content} c={c} />
        </h3>
      );
    case 'blockquote':
      return <blockquote className="rt-quote">{inner(b.content)}</blockquote>;
    case 'bulletList':
      return (
        <ul className="rt-ul">
          {b.content.map((it, i) => (
            <li key={i}>{inner(it.content)}</li>
          ))}
        </ul>
      );
    case 'orderedList':
      return (
        <ol className="rt-ol" start={b.attrs.start}>
          {b.content.map((it, i) => (
            <li key={i}>{inner(it.content)}</li>
          ))}
        </ol>
      );
    case 'taskList':
      return (
        <ul className="rt-tasks">
          {b.content.map((it, i) => (
            <li key={i} className="rt-task" data-checked={it.attrs.checked}>
              <span className="rt-task-box">
                <Checkbox checked={it.attrs.checked} disabled aria-label={it.attrs.checked ? 'Fait' : 'À faire'} />
              </span>
              <div>{inner(it.content)}</div>
            </li>
          ))}
        </ul>
      );
    case 'codeBlock':
      return (
        <pre className="rt-pre">
          <code>{b.content.map(t => t.text).join('')}</code>
        </pre>
      );
    case 'horizontalRule':
      return <hr className="rt-hr" />;
  }
}

/** Each block's first media index (the image viewer's: the document's media in their order, a table's cells
 *  included). */
function mediaIndexes(blocks: readonly DocRootBlock[]) {
  let n = 0;
  return blocks.map(b => {
    const first = n;
    n += docMedia({ v: 1, title: '', content: [b] }).length;
    return first;
  });
}

export function DocView({ doc, pictures, c, only, className }: Props) {
  const blocks: DocRootBlock[] = only ?? doc.content;
  const index = mediaIndexes(blocks);
  useFonts(docFonts(doc));
  return (
    <div className={cls('rt-doc', className)}>
      {!only && doc.title && (
        <h1 className="rt-title">
          <RichText text={doc.title} custom={c.custom} links={false} />
        </h1>
      )}
      {blocks.map((b, i) =>
        b.type === 'media' ? (
          <Figure key={i} a={b.attrs} index={index[i]!} pictures={pictures} c={c} />
        ) : b.type === 'table' ? (
          <DocTable key={i} t={b} first={index[i]!} pictures={pictures} c={c} />
        ) : (
          <Block key={i} b={b} c={c} pictures={pictures} />
        ),
      )}
    </div>
  );
}
