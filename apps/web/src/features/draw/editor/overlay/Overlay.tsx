// The editor's overlay (spec « Habillage de l'éditeur »), laid over the
// canvas and fixed to the editor (never to the picture): the title and the top bar, the tools on the left edge, the
// colours then the tool's options at the bottom left, the layers against the right edge above the round buttons, the
// layer limit's message near the tools, what a chosen text box says of its fitting (BoxNote.tsx), an evolution's
// banner above the board (motion/), the help. Its places:
// editor.css (`is-narrow`: 360 px; `is-low`: a low panel). While a rich text is written (rich/), only the view, the
// trail and « Terminé », and Annuler / Rétablir stay: the host's box and its tools take the rest, the box under them all.
import type { ReactNode } from 'react';
import type { GlassTone } from '../../../../design';
import { ReductionHost } from '../anim/ReductionHost';
import { BakeHost } from '../levels/BakeConfirm';
import { TextBoxNote } from './BoxNote';
import { LayersPanel } from '../layers/LayersPanel';
import { MotionParts } from '../motion/MotionParts';
import { RichLevel } from '../rich/RichLevel';
import { useEditor } from '../store/context';
import type { ToolDef } from '../tools/types';
import { ColourBar } from './ColourBar';
import { CornerBar } from './CornerBar';
import { HelpWindow } from './HelpWindow';
import { LimitNote } from './LimitNote';
import { OptionsBar } from './OptionsBar';
import { ToolColumn } from './ToolColumn';
import { TopBar } from './TopBar';

export interface OverlayProps {
  tools: readonly ToolDef[];
  title: ReactNode;
  /** The title as one control with its menu (types.ts `titleMenu`). */
  titleMenu?: ReactNode;
  send: ReactNode;
  /** The host saves on Ctrl+S (the help lists it). */
  saves: boolean;
  /** « Fermer » (absent: none). */
  onClose?: () => void;
  narrow: boolean;
  low: boolean;
  /** The buttons the tool column has room for (tool-room.ts; null: all). */
  toolRoom?: number | null;
  /** The glass's tone, and the theme button's request for the other (absent: no button). */
  glass: GlassTone;
  onGlassChange?(tone: GlassTone): void;
  /** The layers panel folded or unfolded by its button, told to the host. */
  onLayersFolded?(folded: boolean): void;
}

export function Overlay({
  tools,
  title,
  titleMenu,
  send,
  saves,
  onClose,
  narrow,
  low,
  toolRoom = null,
  glass,
  onGlassChange,
  onLayersFolded,
}: OverlayProps) {
  const tool = useEditor(s => s.tool);
  const writing = useEditor(s => s.writingRich !== null);
  if (writing)
    return (
      <RichLevel narrow={narrow}>
        <TopBar
          title={title}
          titleMenu={titleMenu}
          onClose={onClose}
          glass={glass}
          onGlassChange={onGlassChange}
          narrow={narrow}
        />
        <CornerBar send={null} viewOnly />
        <HelpWindow tools={tools} saves={saves} />
      </RichLevel>
    );
  return (
    <>
      <TopBar
        title={title}
        titleMenu={titleMenu}
        onClose={onClose}
        glass={glass}
        onGlassChange={onGlassChange}
        narrow={narrow}
      />
      <ToolColumn tools={tools} room={toolRoom} />
      <MotionParts compact={narrow || low} />
      <LimitNote />
      <TextBoxNote />
      <div className="draw-bottom">
        <ColourBar />
        <OptionsBar tool={tools.find(t => t.id === tool)} compact={narrow} />
      </div>
      <LayersPanel pill={narrow || low} onFold={onLayersFolded} />
      <CornerBar send={send} />
      <HelpWindow tools={tools} saves={saves} />
      <ReductionHost />
      <BakeHost />
    </>
  );
}
