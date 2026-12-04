// The preview of a message's first link, read by the server (openspec: chat-activity, Aperçu des liens): a card (site,
// title, description, picture — a click opens it big, openspec: add-image-viewer), or a video — its thumbnail and a
// play button, the player loaded only after a click: then the place the chat's one player stands in while the message
// is shown (features/chat/video, openspec: fix-chat-youtube), and « Fermer la vidéo ».
import type { LinkPreview as Preview } from '@slopesque/shared';
import { cls, cssVars, Icon, IconButton, Pressable } from '../../../design';
import { isPlainClick } from '../../../lib/links';
import { cssUrl } from '../model';
import { placeRef } from '../video/dock';

const EXTERNAL = { target: '_blank', rel: 'noopener noreferrer nofollow' } as const;

interface LinkPreviewProps {
  p: Preview;
  /** The chat's player plays this video (it stands in the message while shown). */
  playing: boolean;
  onPlay: () => void;
  /** « Fermer la vidéo »: the player stops, the thumbnail is back. */
  onStop: () => void;
  /** A plain click on the title: where to open it is asked (LinkMenu); Ctrl or the middle button stay the browser's. */
  onLink: (href: string, link: HTMLAnchorElement) => void;
  /** A card's picture opens the image viewer (openspec: add-image-viewer). */
  onOpen: () => void;
}

export function LinkPreview({ p, playing, onPlay, onStop, onLink, onOpen }: LinkPreviewProps) {
  const site = (
    <span className="lp-site">
      <Icon name="link" />
      {p.site}
    </span>
  );
  const head = (
    <>
      {p.kind === 'video' ? (
        <span className="lp-bar">
          {site}
          {playing && <IconButton icon="close" size="sm" label="Fermer la vidéo" onClick={onStop} />}
        </span>
      ) : (
        site
      )}
      <a
        className="lp-title"
        href={p.url}
        {...EXTERNAL}
        onClick={e => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          onLink(p.url, e.currentTarget);
        }}
      >
        {p.title}
      </a>
    </>
  );
  if (p.kind === 'video')
    return (
      <div className="link-preview is-video">
        {head}
        {playing ? (
          <div className="lp-player" ref={placeRef} />
        ) : (
          <Pressable
            className="lp-thumb"
            style={cssVars({ img: cssUrl(p.image ?? '') })}
            title="Lire la vidéo ici"
            aria-label={`Lire la vidéo ${p.title}`}
            onClick={onPlay}
          >
            <span className="lp-play">
              <Icon name="play" />
            </span>
          </Pressable>
        )}
      </div>
    );
  return (
    <div className={cls('link-preview is-card', p.image && 'has-image')}>
      <div className="lp-text">
        {head}
        {p.text && <p className="lp-desc">{p.text}</p>}
      </div>
      {p.image && (
        <Pressable className="lp-open" aria-label="Ouvrir l'image de l'aperçu en grand" onClick={onOpen}>
          <img className="lp-image" src={p.image} alt="" loading="lazy" draggable={false} />
        </Pressable>
      )}
    </div>
  );
}
