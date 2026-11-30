// ?kit: Lightbox over a framed area (its positioned parent), as it shows a picture: the backdrop, the picture and its
// round glass ✕; a click on the backdrop, the ✕ or Escape close it (fading out), « Rouvrir » shows it again.
import { useState } from 'react';
import { Button, IconButton, Lightbox, Toolbar } from '../../../design';

export const title = 'Lightbox';
export const order = 94;

export default function Lightboxes() {
  const [state, setState] = useState<'open' | 'leaving' | 'closed'>('open');
  const close = () => setState('leaving');
  return (
    <>
      <div className="kit-row">
        <Button variant="ghost" onClick={() => setState('open')} disabled={state !== 'closed'}>
          Rouvrir
        </Button>
      </div>
      <div className="kit-lightbox-frame">
        <p>Le contenu du panneau, dessous.</p>
        {state !== 'closed' && (
          <Lightbox
            label="Image de Léa"
            onDismiss={close}
            leaving={state === 'leaving'}
            onClosed={() => setState('closed')}
          >
            <div className="kit-lightbox-pic" />
            <div className="kit-lightbox-close">
              <IconButton icon="close" label="Fermer" shape="round" tone="glass" tip onClick={close} />
            </div>
            <div className="kit-lightbox-tools">
              <Toolbar label="Zoom" tone="glass">
                <IconButton icon="zoomOut" label="Dézoomer" tip />
                <IconButton icon="zoomIn" label="Zoomer" tip />
              </Toolbar>
            </div>
          </Lightbox>
        )}
      </div>
    </>
  );
}
