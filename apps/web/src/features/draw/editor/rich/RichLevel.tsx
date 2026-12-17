// The « Texte » level on screen (spec draw-app « Calque texte riche : le niveau Texte »): in the place of the level bar,
// the trail « ‹ Page 3 › Texte » (the host names the level the text is in) and « ✓ Terminé »; in the place of the tool
// column, the container of the host box's tools; over the canvas, the host's box laid on the layer's box at the view's
// zoom (turned with it), following the view as it moves, and under it the container of what the box says of its text
// (overlay/BoxNote.tsx: its fitting). The rest of the drawing's chrome is gone (Overlay.tsx). The
// box is a part of the picture: painted first, under every control of the level (`children`: the top bar, the zoom,
// the help), as the canvas is, wherever the view takes it. Narrow, the trail goes right of the tools, whatever their
// width (a low panel wraps them in a second column).
import { useState, type ReactNode } from 'react';
import { layerCorners, type RichLayer } from '@slopesque/draw';
import { Breadcrumb, Button } from '../../../../design';
import type { RichPlugin } from '../host';
import { BoxNote, useView } from '../overlay/BoxNote';
import { useEditor, useEditorStore } from '../store/context';
import { frameDoc } from '../store/levels';
import { changeRich, closeRich } from './session';

interface RichBoxParts {
  rich: RichPlugin;
  layer: RichLayer;
  tools: HTMLElement | null;
  note: HTMLElement | null;
}

function RichBox({ rich, layer, tools, note }: RichBoxParts) {
  const store = useEditorStore();
  const view = useView();
  const [opened] = useState(layer); // the box starts from the layer as the level opened, then writes it itself
  const { Box } = rich;
  const { t } = layer;
  const w = layer.w * view.zoom;
  const h = layer.h * view.zoom;
  const flip = `scale(${t.flipX ? -1 : 1}, ${t.flipY ? -1 : 1})`;
  return (
    <div
      className="draw-rich-box"
      style={{
        width: w,
        height: h,
        transform: `translate(${view.x + t.x * view.zoom - w / 2}px, ${view.y + t.y * view.zoom - h / 2}px) rotate(${t.rotation}deg) ${flip}`,
      }}
    >
      <Box
        layer={opened}
        zoom={view.zoom}
        toolbar={tools}
        note={note}
        onChange={(patch, blobs) => changeRich(store, patch, blobs)}
        close={() => closeRich(store)}
      />
    </div>
  );
}

export function RichLevel({ narrow, children }: { narrow: boolean; children: ReactNode }) {
  const store = useEditorStore();
  const rich = useEditor(s => s.host.rich);
  const [tools, setTools] = useState<HTMLElement | null>(null);
  const [note, setNote] = useState<HTMLElement | null>(null);
  const layer = useEditor(s => {
    const id = s.writingRich?.id;
    const l = id ? frameDoc(s).layers.find(x => x.id === id) : undefined;
    return l?.kind === 'rich' ? l : null;
  });
  if (!rich || !layer) return children;
  const trail = (
    <Breadcrumb
      className="draw-levels"
      label="Niveaux"
      items={[rich.pageName, 'Texte']}
      compact={narrow}
      levels={2}
      onSelect={() => closeRich(store)}
      action={
        <Button size="xs" icon="check" data-tip={`Revenir à ${rich.pageName} (Échap)`} onClick={() => closeRich(store)}>
          Terminé
        </Button>
      }
    />
  );
  return (
    <>
      <RichBox key={layer.id} rich={rich} layer={layer} tools={tools} note={note} />
      <BoxNote corners={layerCorners(layer) ?? []} slot={setNote} />
      {children}
      {!narrow && trail}
      <div className="draw-rich-side">
        <div ref={setTools} className="draw-rich-tools" />
        {narrow && trail}
      </div>
    </>
  );
}
