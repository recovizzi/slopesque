// The creation window (openspec add-draw-app, « Nouveau projet : format, animation et fond »; the refinement of
// 2026-12-04): the same for « Page vide », « Partir d'une image » and a picture arriving from another app, in three
// parts clearly apart — the format (Libre by default), « Animation » (the frame strip on from the start; Libre, Carré
// and 16:9 then 800 px at most) and the background —, a preview that follows the choice with the picture in it, and
// the format's name and size. « Plus tard » (an arrival) keeps Libre at the picture's size.
import { useMemo, useState } from 'react';
import { FORMAT_NAMES, FULL_PROFILE, WHITE, type EditorProfile, type FormatKey, type Rgba } from '@slopesque/draw';
import { Button, Modal, ModalButtons, Note, Switch } from '../../../design';
import { blankFor, type NewChoice } from './create';
import { formatNote, sizeLine } from './model';
import { Backgrounds, Formats, Preview, type FormatTile } from './NewProjectParts';
import type { Picture } from './picture';

export interface NewProjectProps {
  picture: Picture | null;
  /** Arriving from another app (the viewer's pencil, Texte riche): « Plus tard » and « Ouvrir ». */
  arrival: boolean;
  /** The project being made (its picture compressed, stored): the buttons wait. */
  busy: boolean;
  profile?: EditorProfile;
  onCreate: (choice: NewChoice) => void;
  onCancel: () => void;
}

const title = (p: Picture | null, arrival: boolean) => {
  if (arrival) return p?.name ? `Ouvrir « ${p.name} » dans Dessin` : 'Ouvrir dans Dessin';
  return p ? (p.name ? `Partir d’une image : ${p.name}` : 'Partir d’une image') : 'Page vide';
};

export function NewProject({ picture, arrival, busy, profile = FULL_PROFILE, onCreate, onCancel }: NewProjectProps) {
  const [format, setFormat] = useState<FormatKey>('free');
  // an animated picture starts animated (its frames, its size); switched off, its first picture is taken
  const [animated, setAnimated] = useState(Boolean(picture?.animated && profile.animation));
  // an arrival keeps its picture's transparency; a page starts white
  const [background, setBackground] = useState<Rgba | null>(arrival ? null : WHITE);
  const choice: NewChoice = { format, animated, background };
  const anim = animated ? profile.animation : null;
  const side = profile.limits.side;
  const canvas = useMemo(
    () => blankFor({ format, animated, background: null }, picture, profile).canvas,
    [format, animated, picture, profile],
  );
  const tiles: FormatTile[] = useMemo(
    () =>
      profile.formats.map(key => {
        const size = blankFor({ format: key, animated, background: null }, picture, profile).canvas;
        return { key, size, note: formatNote(key, anim, side, key === 'free' && picture ? size : null) };
      }),
    [profile, animated, anim, side, picture],
  );
  const later = () => onCreate({ format: 'free', animated, background });
  return (
    <Modal
      title={title(picture, arrival)}
      onClose={onCancel}
      size="lg"
      className="dw-new"
      closeButton
      as="form"
      onSubmit={e => {
        e.preventDefault();
        if (!busy) onCreate(choice);
      }}
    >
      <Preview
        canvas={canvas}
        background={background}
        picture={picture}
        line={{ name: FORMAT_NAMES[format], size: sizeLine(format, canvas, anim, side) }}
      />
      <Formats tiles={tiles} value={format} onChange={setFormat} />
      {profile.animation && (
        <div className="dw-new-anim">
          <Switch checked={animated} onChange={setAnimated} label="Animation" />
          {picture?.animated && !animated && <Note size="sm">Image fixe : la première</Note>}
        </div>
      )}
      <div className="dw-new-bg">
        <b>Fond</b>
        <Backgrounds value={background} onChange={setBackground} />
      </div>
      <ModalButtons>
        <Button variant="ghost" disabled={busy} onClick={arrival ? later : onCancel}>
          {arrival ? 'Plus tard' : 'Annuler'}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? 'Création…' : arrival ? 'Ouvrir' : 'Créer'}
        </Button>
      </ModalButtons>
    </Modal>
  );
}
