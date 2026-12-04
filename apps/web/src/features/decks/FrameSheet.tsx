// One trump of a set framed (openspec: add-decks-app, « Cadrer une image de carte »): the card as the game draws it
// (white border, golden edge, its numbers in their white corners, never covered), the picture moved and zoomed in it
// (Framer); beside it the zoom, « Recentrer », « Changer l'image… », « Remettre le Classique » (this trump only), the
// card at real size (in the hand, in the host's list), ‹ › to the next trumps. « Enregistrer » sends the frame (a
// still picture framed here, an animation with its frame). A card with a picture starts from its large version kept.
import { useEffect, useRef, useState } from 'react';
import type { DeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Button, FileInput, Icon, IconButton, Note, Range, ScrollArea, Tilt } from '../../design';
import { TrumpCard } from '../cards/tarot/TarotCard';
import { CORNER_BOX } from '../cards/tarot/model';
import { framed, Framer } from './Framer';
import { fromCard, fromFile, sendCard, type Source } from './image';
import { CENTRED, cardName, ko, zoomed, ZOOM, type Framing } from './model';
import { change } from './store';

interface Props {
  set: DeckView;
  n: number;
  narrow: boolean;
  onMove: (n: number) => void;
  onClose: () => void;
}

export function FrameSheet({ set, n, narrow, onMove, onClose }: Props) {
  const card = set.cards[String(n)];
  const [src, setSrc] = useState<Source | null>(null),
    [framing, setFraming] = useState<Framing>(CENTRED),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!card) return;
    let live = true;
    void fromCard(card).then(s => {
      if (!live) return;
      if (typeof s === 'string') useStore.getState().fail(s);
      else setSrc(s);
    });
    return () => {
      live = false;
    };
  }, [card]);
  const frame = (f: Framing) => {
    setFraming(f);
    setDirty(true);
  };
  const choose = async (f: File) => {
    const s = await fromFile(f);
    if (typeof s === 'string') return useStore.getState().fail(s);
    setSrc(s);
    setFraming(CENTRED);
    setDirty(true);
  };
  /** The frame sent (when changed), then `then`. */
  const save = async (then: () => void) => {
    if (src && dirty) {
      setBusy('Envoi…');
      const up = await sendCard('trump', src, framing);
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
  const picture = src ? framed('trump', src, framing) : undefined;
  const prev = (n + 21) % 22,
    next = (n + 1) % 22;
  return (
    <div className="dk-sheet">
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
            src={src}
            framing={framing}
            onFraming={frame}
            label={`${cardName(n)} : l’image à cadrer`}
            card={p => <TrumpCard n={n} picture={p ?? undefined} />}
            guides={
              <>
                <path d={CORNER_BOX} />
                <path d={CORNER_BOX} transform="rotate(180 30 42)" />
              </>
            }
          />
          <small className="dk-frame-help">
            <Icon name="hand" /> {src ? 'Glisse l’image ; molette : zoom' : 'Choisis une image pour cet atout'}
          </small>
        </div>
        <div className="dk-frame-side">
          <label className="dk-zoom">
            <Icon name="zoomOut" />
            <Range
              min={ZOOM.min}
              max={ZOOM.max}
              step={0.01}
              value={framing.zoom}
              disabled={!src}
              onChange={z => frame(zoomed(framing, z))}
              aria-label="Zoom"
            />
            <Icon name="zoomIn" />
          </label>
          <div className="dk-row">
            <Button size="sm" variant="ghost" icon="fit" disabled={!src} onClick={() => frame(CENTRED)}>
              Recentrer
            </Button>
            <Button size="sm" variant="ghost" icon="image" onClick={() => file.current?.click()}>
              {src ? 'Changer l’image…' : 'Choisir une image…'}
            </Button>
          </div>
          <FileInput ref={file} accept="image/*" onFiles={f => void choose(f[0]!)} />
          <Button size="sm" variant="ghost" icon="reset" disabled={!card} onClick={() => void classic()}>
            Remettre le Classique
          </Button>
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
        <Button disabled={!dirty || !!busy} onClick={() => void save(onClose)}>
          Enregistrer
        </Button>
      </div>
    </div>
  );
}
