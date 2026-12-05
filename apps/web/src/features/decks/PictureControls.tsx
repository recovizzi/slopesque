// The controls of a card's picture (openspec: add-decks-app, « Cadrer une image de carte », « Un dos de carte »), the
// same for a trump and a back: the zoom, « Recentrer », « Changer l'image… » (« Choisir une image… » without one) and,
// under them, the way back each one names (`reset`: « Remettre le Classique » for a trump, « Revenir à l'image
// enregistrée » for a back). FrameHelp: the line under the framing. PictureDrop: the view that takes a picture dropped
// on it (the library's DropZone, its hint over the view) or pasted (Ctrl+V; a clipboard holding text too pastes the
// text, as in the chat) with the focus in the view or nowhere (<body>: the card that opened it is gone, a button
// clicked got disabled), so that a paste needs no click first.
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { Button, DropZone, FileInput, Icon, Slider } from '../../design';
import { pastedFile } from '../../lib/image-file';
import { CENTRED, zoomed, ZOOM } from './model';
import type { Picture } from './usePicture';

export interface PictureReset {
  label: string;
  disabled: boolean;
  onClick: () => void;
}

export function PictureControls({ pic, reset }: { pic: Picture; reset: PictureReset }) {
  const file = useRef<HTMLInputElement>(null);
  const has = !!pic.src;
  return (
    <>
      <div className="dk-zoom">
        <Icon name="zoomOut" />
        <Slider
          className="dk-zoom-slider"
          compact
          label="Zoom"
          min={ZOOM.min}
          max={ZOOM.max}
          step={0.01}
          unit="×"
          value={pic.framing.zoom}
          disabled={!has}
          onChange={z => pic.frame(zoomed(pic.framing, z))}
        />
        <Icon name="zoomIn" />
      </div>
      <div className="dk-row">
        <Button size="sm" variant="ghost" icon="fit" disabled={!has} onClick={() => pic.frame(CENTRED)}>
          Recentrer
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon="image"
          data-tip="Ou dépose-la ici, ou colle-la (Ctrl+V)"
          onClick={() => file.current?.click()}
        >
          {has ? 'Changer l’image…' : 'Choisir une image…'}
        </Button>
      </div>
      <FileInput ref={file} accept="image/*" onFiles={f => void pic.choose(f[0]!)} />
      <Button size="sm" variant="ghost" icon="reset" disabled={reset.disabled} onClick={reset.onClick}>
        {reset.label}
      </Button>
    </>
  );
}

export function FrameHelp({ has }: { has: boolean }) {
  return (
    <small className="dk-frame-help">
      <Icon name="hand" /> {has ? 'Glisse l’image ; molette : zoom' : 'Choisis, dépose ou colle une image'}
    </small>
  );
}

interface DropProps {
  /** The hint shown while a file is dragged over. */
  label: string;
  enabled: boolean;
  onFile: (file: File) => void;
  children: ReactNode;
}

export function PictureDrop({ label, enabled, onFile, children }: DropProps) {
  const box = useRef<HTMLDivElement>(null);
  const paste = useEffectEvent((e: ClipboardEvent) => {
    const at = e.target as Node | null;
    if (!enabled || !e.clipboardData || (at !== document.body && !box.current?.contains(at))) return;
    const file = pastedFile(e.clipboardData);
    if (!file?.type.startsWith('image/')) return; // a text: pasted as always
    e.preventDefault();
    onFile(file);
  });
  useEffect(() => {
    const on = (e: ClipboardEvent) => paste(e);
    document.addEventListener('paste', on);
    return () => document.removeEventListener('paste', on);
  }, []);
  return (
    <DropZone className="dk-sheet" label={label} icon="image" enabled={enabled} contain onFile={onFile}>
      <div ref={box} className="dk-sheet-in">
        {children}
      </div>
    </DropZone>
  );
}
