// Flouter une zone (K; spec « Pot, pipette, toile, zone floue »): dragging draws a zone — a rectangle or an ellipse
// (Maj: a square, a circle; Alt: from the centre), a layer of its own — that blurs or pixelates what is painted under
// it, changing nothing (the engine draws it from the canvas under it: fabric/zone.ts). Its options: the shape, the
// effect, the amount; with one zone chosen they are that zone's, and changing them changes it.
import { addLayer, makeZone, setZone, ZONE_AMOUNT, type Pt, type ZoneLayer, type ZoneSettings } from '@slopesque/draw';
import type { ReactNode } from 'react';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { OptionChoice, OptionSlider, type OptionsProps } from './option-parts';
import { useToolOptions } from './options';
import { dragShape } from './shape-drag';
import { defineTool, type PointerTool, type ToolContext, type ToolDef } from './types';
import { frameDoc } from '../store/levels';

export type ZoneOptions = ZoneSettings;

/** A zone from the press to the pointer (null: too small). */
function drawn(ctx: ToolContext<ZoneOptions>, from: Pt, to: Pt, m: { shift: boolean; alt: boolean }): ZoneLayer | null {
  const o = ctx.options();
  const box = dragShape(from, to, o.shape, m, 0);
  return box && makeZone(ctx.doc(), { shape: o.shape, w: box.w, h: box.h, mode: o.mode, amount: o.amount }, box);
}

function zoneSession(ctx: ToolContext<ZoneOptions>): PointerTool {
  let from: Pt | null = null;
  const stop = () => {
    from = null;
    ctx.preview(null);
  };
  return {
    down(e) {
      const doc = ctx.doc();
      const limit = ctx.profile.limits.layers;
      if (doc.layers.length >= limit)
        return void ctx.apply(
          { ok: false, refusal: { kind: 'layers', limit, count: doc.layers.length } },
          { adding: 'zone' },
        );
      from = e.p;
    },
    move(e) {
      if (!from) return;
      const zone = drawn(ctx, from, e.p, e);
      ctx.preview({ layers: zone ? [zone] : [] });
    },
    up(e) {
      if (!from) return;
      const zone = drawn(ctx, from, e.p, e);
      stop();
      if (zone) ctx.apply(addLayer(ctx.doc(), zone, ctx.profile), { select: [zone.id], adding: 'zone', onScope: true });
    },
    cancel: stop,
  };
}

function ZoneOptionsBar({ compact }: OptionsProps): ReactNode {
  const store = useEditorStore();
  const [o, set] = useToolOptions(zoneTool);
  const doc = useFrameDoc();
  const selection = useEditor(s => s.selection);
  const one = selection.length === 1 ? doc.layers.find(l => l.id === selection[0]) : undefined;
  const zone = one?.kind === 'zone' && !one.locked ? one : null;
  const shown: ZoneSettings = zone ?? o;
  const change = (patch: Partial<ZoneSettings>) => {
    set(patch);
    if (zone) {
      const s = store.getState();
      s.apply(setZone(frameDoc(s), zone.id, patch), { gesture: `zone:${zone.id}` });
    }
  };
  return (
    <>
      <OptionChoice
        label="Forme"
        value={shown.shape}
        choices={[
          { value: 'rect', icon: 'shapeRect', label: 'Rectangle' },
          { value: 'ellipse', icon: 'shapeEllipse', label: 'Ellipse' },
        ]}
        compact={compact}
        onChange={shape => change({ shape })}
      />
      <OptionChoice
        label="Effet"
        value={shown.mode}
        choices={[
          { value: 'blur', icon: 'blur', label: 'Flou' },
          { value: 'pixelate', icon: 'pixelate', label: 'Pixels' },
        ]}
        compact={compact}
        onChange={mode => change({ mode })}
      />
      <OptionSlider
        label="Intensité"
        value={shown.amount}
        min={ZONE_AMOUNT.min}
        max={ZONE_AMOUNT.max}
        unit=" px"
        compact={compact}
        onChange={amount => change({ amount })}
      />
    </>
  );
}

export const zoneTool: ToolDef<ZoneOptions> = defineTool<ZoneOptions>({
  id: 'zone',
  label: 'Flouter une zone',
  icon: 'blurArea',
  group: 'rare',
  keys: [{ key: 'k', label: 'Flouter une zone' }],
  defaults: { shape: 'rect', mode: 'blur', amount: ZONE_AMOUNT.initial },
  engine: { kind: 'pointer', cursor: 'crosshair' },
  pointer: zoneSession,
  Options: ZoneOptionsBar,
  help: {
    body: (
      <p>
        Glisser pose une zone, rectangle ou ellipse (Maj : carré, cercle ; Alt : depuis le centre), qui floute ou
        pixellise ce qui est sous elle, sans rien changer : déplacée, elle floute ce qui passe dessous. C’est un calque
        qu’on déplace, redimensionne et règle à tout moment.
      </p>
    ),
  },
});
