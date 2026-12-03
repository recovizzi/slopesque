// A Texte riche document rendered by React (openspec: add-richtext-app, design decision 8), the same in the reader,
// the preview and the chat's card (its first blocks): its title, its blocks — paragraphs, headings (Titre 1 and 2 under
// the title: h2 and h3), quotes, lists, checkboxes (read only: the author's), code, separators — and its media (a
// figure: its picture at its size and alignment, a GIF's badge, its caption; gone: « Image plus disponible »). The
// stylesheet (doc.css, `.rt-doc`) is the editor's too, so the preview is what the editor shows. Never HTML.
import type { DocBlock, DocMediaAttrs, DocPicture, DocRootBlock, RichDoc } from '@slopesque/shared';
import { Badge, Checkbox, cls, cssVars, Icon, Pressable, RichText } from '../../../design';
import { goneLabel, MEDIA_NAME, stickerPx } from '../model';
import { DocInlines, type DocContext } from './DocInline';

interface Props {
  doc: RichDoc;
  pictures: Record<string, DocPicture | null>;
  c: DocContext;
  /** Only these blocks (the card's first lines); its title not shown. */
  only?: DocBlock[];
  className?: string;
}

/** A media's picture: a GIF by its link, an image or a sticker by the message's pictures (null: gone). */
export function pictureOf(a: DocMediaAttrs, pictures: Record<string, DocPicture | null>) {
  if (a.kind === 'gif') return a.gif ? { src: a.gif.url, w: a.gif.w, h: a.gif.h } : null;
  const p = a.ref ? pictures[a.ref] : null;
  return p ? { src: p.src, w: p.w, h: p.h } : null;
}

/** A media's frame: its width (a third, two thirds, the whole; a sticker 96 or 160 px; never past its own width). */
export const frameVars = (a: DocMediaAttrs, w: number, h: number) =>
  cssVars({
    'rt-w': a.kind === 'sticker' ? `${stickerPx(a.size)}px` : w ? `${w}px` : null,
    'rt-ratio': w && h ? `${w} / ${h}` : null,
  });

function Figure({
  a,
  index,
  pictures,
  c,
}: {
  a: DocMediaAttrs;
  index: number;
  pictures: Props['pictures'];
  c: DocContext;
}) {
  const pic = pictureOf(a, pictures);
  const name = MEDIA_NAME[a.kind];
  const img = pic && <img src={pic.src} alt={a.caption ?? name} loading="lazy" draggable={false} />;
  return (
    <figure className={cls('rt-media', `is-${a.kind}`, `size-${a.size}`, `align-${a.align}`)}>
      <div className="rt-media-frame" style={frameVars(a, pic?.w ?? 0, pic?.h ?? 0)}>
        {!pic ? (
          <span className="rt-media-gone">
            <Icon name="imageOff" />
            {goneLabel(a.kind)}
          </span>
        ) : c.onPicture && a.kind !== 'sticker' ? (
          <Pressable
            className="rt-media-box"
            aria-label={`Agrandir : ${a.caption ?? name}`}
            onClick={() => c.onPicture!(index)}
          >
            {img}
          </Pressable>
        ) : (
          <span className="rt-media-box">{img}</span>
        )}
        {pic && a.kind === 'gif' && (
          <Badge tone="neutral" size="xs" className="rt-gif-badge">
            GIF
          </Badge>
        )}
        {a.caption && (
          <figcaption className="rt-caption">
            <RichText text={a.caption} custom={c.custom} onLink={c.onLink} />
          </figcaption>
        )}
      </div>
    </figure>
  );
}

function Block({ b, c, pictures }: { b: DocBlock; c: DocContext; pictures: Props['pictures'] }) {
  const inner = (xs: DocBlock[]) => xs.map((x, i) => <Block key={i} b={x} c={c} pictures={pictures} />);
  switch (b.type) {
    case 'paragraph':
      return (
        <p className="rt-p">
          <DocInlines content={b.content} c={c} />
        </p>
      );
    case 'heading':
      return b.attrs.level === 1 ? (
        <h2 className="rt-h1">
          <DocInlines content={b.content} c={c} />
        </h2>
      ) : (
        <h3 className="rt-h2">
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

/** Each block's media index (the image viewer's), -1 for a block that is not a media. */
function mediaIndexes(blocks: readonly DocRootBlock[]) {
  let n = 0;
  return blocks.map(b => (b.type === 'media' ? n++ : -1));
}

export function DocView({ doc, pictures, c, only, className }: Props) {
  const blocks: DocRootBlock[] = only ?? doc.content;
  const index = mediaIndexes(blocks);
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
        ) : (
          <Block key={i} b={b} c={c} pictures={pictures} />
        ),
      )}
    </div>
  );
}
