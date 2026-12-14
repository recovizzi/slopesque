// A media block in the editor (openspec: add-richtext-app, « Médias »): its picture as the reader shows it (doc.css),
// a GIF's badge, its caption; while it uploads, « Envoi… »; gone, « Image plus disponible ». Selected (a click, the
// arrows), its bar: the quick sizes (a third, two thirds, the whole; a sticker 96 or 160 px), the alignment, « Légende »
// (an image, a GIF: a field under it, 200 characters), « Modifier dans Dessin » (an image only, when the profile has
// it: draw.ts, add-draw-app), « Remplacer » (the choice of a media under it: Insert.tsx), « Retirer »; the grip drags
// it (Alt+↑ / Alt+↓ move it too).
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { RICH_DOC_LIMITS, type DocMediaAlign, type DocMediaSize } from '@slopesque/shared';
import { Badge, Button, cls, Icon, IconButton, Segmented, TextInput } from '../../../design';
import type { MediaViewAttrs } from '../convert';
import { ALIGNS, goneLabel, MEDIA_NAME, sizeOptions } from '../model';
import { frameVars } from '../view/DocFigure';
import { editInDraw } from './draw';
import { useWriting } from './parts';
import { usePicks } from './picks';

export function MediaView({ editor, node, selected, updateAttributes, deleteNode, getPos }: ReactNodeViewProps) {
  const pickers = usePicks();
  const { parts } = useWriting();
  const a = node.attrs as MediaViewAttrs & { upload: string | null };
  const name = MEDIA_NAME[a.kind];
  const captioned = a.kind !== 'sticker';
  return (
    <NodeViewWrapper
      as="figure"
      className={cls('rt-media', `is-${a.kind}`, `size-${a.size}`, `align-${a.align}`, selected && 'is-selected')}
      data-media={a.kind}
    >
      <div className="rt-media-frame" style={frameVars(a, a.w, a.h)}>
        <span className="rt-media-box" data-drag-handle="">
          {a.src ? (
            <img src={a.src} alt={a.caption ?? name} draggable={false} />
          ) : (
            <span className="rt-media-gone">
              <Icon name="imageOff" />
              {goneLabel(a.kind)}
            </span>
          )}
          {a.upload && <span className="rt-media-busy">Envoi…</span>}
        </span>
        {a.src && a.kind === 'gif' && (
          <Badge tone="neutral" size="xs" className="rt-gif-badge">
            GIF
          </Badge>
        )}
        {captioned && a.caption !== null && (selected || a.caption) && (
          <figcaption className="rt-caption">
            {selected ? (
              <TextInput
                value={a.caption}
                maxLength={RICH_DOC_LIMITS.caption}
                placeholder="Légende (facultative)"
                aria-label="Légende"
                onChange={e => updateAttributes({ caption: e.target.value })}
              />
            ) : (
              a.caption
            )}
          </figcaption>
        )}
      </div>
      {selected && (
        <div className="rt-media-bar" contentEditable={false} role="toolbar" aria-label={`${name} : réglages`}>
          <Icon name="grip" className="rt-media-grip" />
          <Segmented<DocMediaSize>
            size="xs"
            label="Taille"
            options={sizeOptions(a.kind)}
            value={a.size}
            onChange={size => updateAttributes({ size })}
          />
          <span className="rt-media-aligns">
            {ALIGNS.map(o => (
              <IconButton
                key={o.value}
                icon={o.icon}
                label={o.label}
                size="sm"
                tip
                pressed={a.align === o.value}
                onClick={() => updateAttributes({ align: o.value satisfies DocMediaAlign })}
              />
            ))}
          </span>
          {captioned && (
            <Button
              size="xs"
              variant="ghost"
              icon="caption"
              pressed={a.caption !== null}
              onClick={() => updateAttributes({ caption: a.caption === null ? '' : null })}
            >
              Légende
            </Button>
          )}
          {parts.drawEdit && a.kind === 'image' && a.src && (
            <Button
              size="xs"
              variant="ghost"
              icon="pencil"
              onClick={() => {
                const at = getPos();
                if (typeof at === 'number') void editInDraw(editor, at);
              }}
            >
              Modifier dans Dessin
            </Button>
          )}
          <Button
            size="xs"
            variant="ghost"
            onClick={e => {
              const at = getPos();
              if (typeof at === 'number') pickers.ask('replace', e.currentTarget, at);
            }}
          >
            Remplacer
          </Button>
          <Button size="xs" variant="ghost" icon="trash" onClick={deleteNode}>
            Retirer
          </Button>
        </div>
      )}
    </NodeViewWrapper>
  );
}
