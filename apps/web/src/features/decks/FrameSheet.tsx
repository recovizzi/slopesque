// One trump of a set framed (openspec: add-decks-app, « Cadrer une image de carte »): the card as the game draws it
// (white border, golden edge, its numbers in their white corners, never covered), the picture moved and zoomed in it
// (Framer); beside it the picture's controls (PictureControls: zoom, « Recentrer », « Changer l'image… », and
// « Remettre le Classique », this trump only), the card at real size (in the hand, in the host's list), ‹ › to the next
// trumps. A picture dropped on the view or pasted replaces it (PictureDrop). « Enregistrer » sends the frame (a still
// picture framed here, an animation with its frame). A card with a picture starts from its large version kept.
import { useState } from 'react';
import type { DeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Button, IconButton, Note, ScrollArea, Tilt } from '../../design';
import { TrumpCard } from '../cards/tarot/TarotCard';
import { CORNER_BOX } from '../cards/tarot/model';
import { framed, Framer } from './Framer';
import { sendCard } from './image';
import { cardName, ko } from './model';
import { FrameHelp, PictureControls, PictureDrop } from './PictureControls';
import { change } from './store';
import { usePicture } from './usePicture';

interface Props {
  set: DeckView;
  n: number;
  narrow: boolean;
  onMove: (n: number) => void;
  onClose: () => void;
}

export function FrameSheet({ set, n, narrow, onMove, onClose }: Props) {
  const card = set.cards[String(n)];
  const pic = usePicture(card),
    [busy, setBusy] = useState('');
  /** The frame sent (when changed), then `then`. */
  const save = async (then: () => void) => {
    if (pic.src && pic.dirty) {
      setBusy('Envoi…');
      const up = await sendCard('trump', pic.src, pic.framing);
      if (up.ok) await change('decks:card', { id: set.id, card: n, mediaId: up.value.id });
      else useStore.getState().fail(up.error);
      setBusy('');
      if (!up.ok) return;
    }
    then();
  };
  const classic = async () => {
    if (card) await change('decks:card', { id: set.id, card: n, mediaId: null });
    onClose();
  };
  const picture = pic.src ? framed('trump', pic.src, pic.framing) : undefined;
  const prev = (n + 21) % 22,
    next = (n + 1) % 22;
  return (
    <PictureDrop
      label="Dépose une image : elle remplace celle de l’atout"
      enabled={!busy}
      onFile={f => void pic.choose(f)}
    >
      <div className="dk-head">
        <IconButton icon="chevronLeft" label={`Retour à « ${set.name} »`} onClick={onClose} />
        <b className="dk-sheet-title">{cardName(n)}</b>
        <span className="dk-set">{set.name}</span>
        <span className="dk-grow" />
        <IconButton icon="chevronLeft" label={cardName(prev)} onClick={() => void save(() => onMove(prev))} />
        <IconButton icon="chevronRight" label={cardName(next)} onClick={() => void save(() => onMove(next))} />
      </div>
      <ScrollArea className="dk-frame-scroll" viewClassName={narrow ? 'dk-frame is-narrow' : 'dk-frame'}>
        <div className="dk-frame-stage">
          <Framer
            shape="trump"
            src={pic.src}
            framing={pic.framing}
            onFraming={pic.frame}
            label={`${cardName(n)} : l’image à cadrer`}
            card={p => <TrumpCard n={n} picture={p ?? undefined} />}
            guides={
              <>
                <path d={CORNER_BOX} />
                <path d={CORNER_BOX} transform="rotate(180 30 42)" />
              </>
            }
          />
          <FrameHelp has={!!pic.src} />
        </div>
        <div className="dk-frame-side">
          <PictureControls
            pic={pic}
            reset={{ label: 'Remettre le Classique', disabled: !card, onClick: () => void classic() }}
          />
          <div className="dk-sizes">
            <span className="dk-sizes-label">Taille réelle</span>
            <span className="dk-sizes-row">
              <span className="dk-size">
                <span className="dk-real hand">
                  <Tilt>
                    <TrumpCard n={n} picture={picture} />
                  </Tilt>
                </span>
                <small>en main</small>
              </span>
              <span className="dk-size">
                <span className="dk-real in-list">
                  <TrumpCard n={n} picture={picture} />
                </span>
                <small>au choix de l’hôte</small>
              </span>
            </span>
          </div>
          <Note>
            Le cadre blanc, la bordure dorée et les numéros (dans leur coin blanc) sont dessinés par Slopesque :
            toujours lisibles, quelle que soit l’image.
            {card && ` Gardée en WebP : ${ko(card.bytes)}${card.animated ? ', animée' : ''}.`}
          </Note>
        </div>
      </ScrollArea>
      <div className="dk-sheet-foot">
        {busy && <small className="dk-busy">{busy}</small>}
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button disabled={!pic.dirty || !!busy} onClick={() => void save(onClose)}>
          Enregistrer
        </Button>
      </div>
    </PictureDrop>
  );
}
