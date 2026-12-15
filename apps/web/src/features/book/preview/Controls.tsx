// The preview's controls (spec F-102, F-103, F-152, the mockup « Voir le livre », DESIGN § 4.8): at the top right
// « Éditer cette page » (not for a version read) and « Fermer »; at the bottom the reader's glass bar — ◀, where the
// reader is, ▶, the sound (the book has some), the zoom (the 3D book only), the full screen — and a thin meter while pictures come. A short pane
// (under 460 px): « Éditer cette page » as an icon. They fade after 3 s without the mouse, unless the focus is in them
// (preview.css).
import type { ReactNode } from 'react';
import { Button, Glass, IconButton, Meter, Toolbar } from '../../../design';

export interface ControlsProps {
  /** Where the reader is (« Pages 4–5 », « Couverture »). */
  label: string;
  /** The share of the pictures come (null: none waiting). */
  loading: number | null;
  /** The 3D book: its zoom shown. */
  zoom: boolean;
  short: boolean;
  fullscreen: boolean;
  first: boolean;
  last: boolean;
  /** The book's sound control (none: the book has no sound). */
  sound?: ReactNode;
  onPrev(): void;
  onNext(): void;
  onZoomIn(): void;
  onZoomOut(): void;
  onFullscreen(): void;
  /** « Éditer cette page » (absent: a version read, nothing to edit). */
  onEdit?: () => void;
  onClose(): void;
}

const round = { tone: 'glass', size: 'lg', shape: 'round', tip: true } as const;

export function Controls(p: ControlsProps) {
  return (
    <>
      <div className="mph-preview-head">
        {p.onEdit &&
          (p.short ? (
            <IconButton icon="pencil" label="Éditer cette page" {...round} onClick={p.onEdit} />
          ) : (
            <Button tone="glass" variant="ghost" icon="pencil" onClick={p.onEdit}>
              Éditer cette page
            </Button>
          ))}
        <IconButton icon="close" label="Fermer l’aperçu" {...round} onClick={p.onClose} />
      </div>
      <div className="mph-preview-foot">
        {p.loading !== null && (
          <Glass className="mph-preview-loading">
            <Meter size="xs" value={p.loading} label="Pages en préparation" />
          </Glass>
        )}
        <Toolbar label="Lecture" tone="glass" size="lg" className="mph-preview-bar">
          <IconButton
            icon="chevronLeft"
            label="Page précédente"
            {...round}
            blocked={p.first ? 'Début du livre' : null}
            onClick={p.onPrev}
          />
          <span className="mph-preview-where" aria-live="polite">
            {p.label}
          </span>
          <IconButton
            icon="chevronRight"
            label="Page suivante"
            {...round}
            blocked={p.last ? 'Fin du livre' : null}
            onClick={p.onNext}
          />
          {p.sound}
          {p.zoom && (
            <>
              <IconButton icon="zoomOut" label="Dézoomer" {...round} onClick={p.onZoomOut} />
              <IconButton icon="zoomIn" label="Zoomer" {...round} onClick={p.onZoomIn} />
            </>
          )}
          <IconButton
            icon="fullscreen"
            label={p.fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            {...round}
            pressed={p.fullscreen}
            onClick={p.onFullscreen}
          />
        </Toolbar>
      </div>
    </>
  );
}
