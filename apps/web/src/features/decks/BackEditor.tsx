// A card back (openspec: add-decks-app, « Un dos de carte »): one picture framed to a card's shape (the same gesture
// and zoom as a trump's), its name, « Bord blanc » (on by default: it reads as a card on any felt) and « Miroir » (its
// top half turned over at the bottom: the same both ways, as a real back), and how the table will show it: a seat's
// cards face down, a card that tilts. A new back asks for its picture first and is created only at « Créer le dos ».
import { useEffect, useRef, useState } from 'react';
import { DECK_NAME_MAX, type DeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import {
  Button,
  Checkbox,
  Felt,
  FileInput,
  Icon,
  IconButton,
  Note,
  Range,
  ScrollArea,
  TextInput,
  Tilt,
  cssVars,
} from '../../design';
import { BackFace } from '../cards/PlayingCard';
import { framed, Framer } from './Framer';
import { fromCard, fromFile, sendCard, type Source } from './image';
import { CENTRED, ko, zoomed, ZOOM, type Framing } from './model';
import { change } from './store';

interface Props {
  /** null: a new back. */
  design: DeckView | null;
  narrow: boolean;
  full: boolean;
  /** A new back's name. */
  name: string;
  onBack: () => void;
  onDelete: () => void;
}

export function BackEditor({ design, narrow, full, name: first, onBack, onDelete }: Props) {
  const card = design?.cards['0'];
  const [name, setName] = useState(design?.name ?? first),
    [edge, setEdge] = useState(design?.edge ?? true),
    [mirror, setMirror] = useState(design?.mirror ?? false),
    [src, setSrc] = useState<Source | null>(null),
    [framing, setFraming] = useState<Framing>(CENTRED),
    [moved, setMoved] = useState(false),
    [busy, setBusy] = useState(false);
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
    setMoved(true);
  };
  const choose = async (f: File) => {
    const s = await fromFile(f);
    if (typeof s === 'string') return useStore.getState().fail(s);
    setSrc(s);
    setFraming(CENTRED);
    setMoved(true);
  };
  const save = async () => {
    if (!src) return;
    setBusy(true);
    let mediaId: string | null = null;
    if (moved || !design) {
      const up = await sendCard('back', src, framing);
      if (!up.ok) {
        setBusy(false);
        return useStore.getState().fail(up.error);
      }
      mediaId = up.value.id;
    }
    const n = name.trim() || first;
    let ok = true;
    if (!design)
      ok = !!(await change('decks:create', { kind: 'back', name: n, back: { mediaId: mediaId!, edge, mirror } }));
    else {
      if (mediaId) ok = !!(await change('decks:card', { id: design.id, card: 0, mediaId }));
      if (ok && (edge !== design.edge || mirror !== design.mirror))
        ok = !!(await change('decks:back', { id: design.id, edge, mirror }));
      if (ok && n !== design.name) ok = !!(await change('decks:rename', { id: design.id, name: n }));
    }
    setBusy(false);
    if (ok) onBack();
  };
  const look = { edge, mirror, cards: {} };
  const picture = src ? framed('back', src, framing) : undefined;
  return (
    <div className="dk-sheet">
      <div className="dk-head">
        <IconButton icon="chevronLeft" label="Mes dos de cartes" onClick={onBack} />
        <b className="dk-sheet-title">{design ? 'Dos' : 'Nouveau dos'}</b>
        <TextInput
          className="dk-title-input"
          value={name}
          maxLength={DECK_NAME_MAX}
          aria-label="Nom du dos"
          onChange={e => setName(e.target.value)}
        />
        {design && (
          <>
            <IconButton
              icon="copy"
              label={full ? 'Dupliquer : dix créations au plus' : 'Dupliquer ce dos'}
              disabled={full}
              onClick={() => void change('decks:duplicate', { id: design.id })}
            />
            <IconButton icon="trash" label="Supprimer ce dos" onClick={onDelete} />
          </>
        )}
      </div>
      <ScrollArea className="dk-frame-scroll" viewClassName={narrow ? 'dk-frame is-narrow' : 'dk-frame'}>
        <div className="dk-frame-stage">
          <Framer
            shape="back"
            src={src}
            framing={framing}
            onFraming={frame}
            label="Le dos à cadrer"
            card={p => <BackFace back={look} picture={p ?? undefined} />}
          />
          <small className="dk-frame-help">
            <Icon name="hand" /> {src ? 'Glisse l’image ; molette : zoom' : 'Choisis l’image de ton dos'}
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
          <Button size="sm" variant={src ? 'ghost' : 'primary'} icon="image" onClick={() => file.current?.click()}>
            {src ? 'Changer l’image…' : 'Choisir une image…'}
          </Button>
          <FileInput ref={file} accept="image/*" onFiles={f => void choose(f[0]!)} />
          <Checkbox label="Bord blanc, comme une vraie carte" checked={edge} onChange={setEdge} />
          <Checkbox label="Miroir : le même dans les deux sens" checked={mirror} onChange={setMirror} />
          <div className="dk-sizes">
            <span className="dk-sizes-label">À table</span>
            <Felt size="sm" className="dk-preview-felt">
              <span className="dk-preview-seat">
                <span className="dk-preview-fan">
                  {[0, 1, 2, 3, 4].map(k => (
                    <span key={k} style={cssVars({ k: k - 2 })}>
                      <BackFace back={src ? look : null} picture={picture} />
                    </span>
                  ))}
                </span>
                <small>{useStore.getState().account?.name ?? ''}</small>
              </span>
              <span className="dk-real hand">
                <Tilt>
                  <BackFace back={src ? look : null} picture={picture} />
                </Tilt>
              </span>
            </Felt>
          </div>
          <Note>
            Une image cadrée au format d’une carte
            {card ? ` ; gardée en WebP : ${ko(card.bytes)}${card.animated ? ', animée' : ''}` : ''}.
          </Note>
        </div>
      </ScrollArea>
      <div className="dk-sheet-foot">
        <Button variant="ghost" onClick={onBack}>
          Annuler
        </Button>
        <Button disabled={!src || busy} onClick={() => void save()}>
          {design ? 'Enregistrer' : 'Créer le dos'}
        </Button>
      </div>
    </div>
  );
}
