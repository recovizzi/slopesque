// What the image viewer shows over its backdrop (openspec: add-image-viewer): the area (measured: everything is placed
// in its pixels), the picture and its view, the ✕ above the picture's top right corner and the controls under it —
// placed from its rest place, so they stay put while it is zoomed, and it passes under them —, the info box at the
// top left, the reply bar at the bottom. Keys + - 0 (outside the reply field) zoom in, out, back to rest.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { cssVars, IconButton } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { animatedFile } from './actions';
import { Controls } from './Controls';
import { InfoBox } from './InfoBox';
import {
  bounds,
  clampPan,
  CONTROLS_MIN,
  fitPicture,
  rest,
  START,
  step,
  type Fit,
  type Picture as Pic,
  type Size,
  type View,
} from './model';
import { Picture, type Act } from './Picture';
import { ReplyBar } from './ReplyBar';

interface ViewerContentProps {
  m: MessageView;
  pic: Pic;
  label: string;
  custom: CustomEmoji[];
  /** The thumbnail it opened from. */
  from: Element | null;
  onClose: () => void;
  /** A window opened over it (the emoji picker): Escape is its own meanwhile. */
  onBusy: (busy: boolean) => void;
}

/** The area's size, followed (ResizeObserver). */
function useAreaSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size] as const;
}

const GAP = 8,
  BUTTON = 32;

/** Where the ✕ and the controls' row go: from the picture at rest (turned by its quarter turns). */
function places(fit: Fit, view: View, area: Size) {
  const b = bounds(fit, 1, view.quarter * 90),
    row = Math.min(Math.max(b.w, CONTROLS_MIN), area.w - 2 * GAP);
  const clampX = (x: number, w: number) => Math.max(GAP, Math.min(x, area.w - GAP - w));
  return {
    close: { x: clampX(fit.cx + b.w / 2 - BUTTON, BUTTON), y: Math.max(GAP, fit.cy - b.h / 2 - GAP - BUTTON) },
    row: { x: clampX(fit.cx - row / 2, row), y: fit.cy + b.h / 2 + GAP, w: row },
  };
}

export function ViewerContent({ m, pic, label, custom, from, onClose, onBusy }: ViewerContentProps) {
  const [areaRef, area] = useAreaSize();
  const [natural, setNatural] = useState<Size | null>(null);
  const [view, setView] = useState<View>(START);
  const [animated, setAnimated] = useState(pic.provider);
  const link = useRef<HTMLAnchorElement>(null);
  const size = natural ?? pic.size;
  const fit = size && area ? fitPicture(size, area, view.quarter) : null;
  const shown = fit && area ? clampPan(view, fit, area) : view;

  const act: Act = f => {
    if (size && area) setView(v => f(v, fitPicture(size, area, v.quarter), area));
  };

  useEffect(() => {
    let on = true;
    void animatedFile(pic).then(a => {
      if (on) setAnimated(a);
    });
    return () => {
      on = false;
    };
  }, [pic]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const t = e.target as Element | null;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !areaRef.current?.closest('.lightbox')?.contains(t))
      return;
    if (t?.closest('input, textarea, [contenteditable="true"]')) return;
    const key = e.key;
    if (key === '+' || key === '=') act((v, f, a) => step(v, 1, f, a));
    else if (key === '-') act((v, f, a) => step(v, -1, f, a));
    else if (key === '0') act(rest);
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  const at = fit && area ? places(fit, shown, area) : null;
  return (
    <>
      <div ref={areaRef} className="viewer-area" />
      {!size && (
        <img className="viewer-preload" src={pic.large} alt="" onLoad={e => setNatural(sizeOf(e.currentTarget))} />
      )}
      {fit && area && (
        <Picture
          src={pic.large}
          label={label}
          fit={fit}
          view={shown}
          areaAt={() => areaRef.current?.getBoundingClientRect() ?? null}
          act={act}
          onFree={free => setView(v => ({ ...v, free }))}
          onSize={s => setNatural(n => (n && n.w === s.w && n.h === s.h ? n : s))}
          from={from}
        />
      )}
      <InfoBox m={m} custom={custom} />
      {at && (
        <>
          <div className="viewer-close" style={cssVars({ x: at.close.x, y: at.close.y })}>
            <IconButton icon="close" label="Fermer" shape="round" tone="glass" tip onClick={onClose} />
          </div>
          <Controls
            style={cssVars({ x: at.row.x, y: at.row.y, w: at.row.w })}
            pic={pic}
            animated={animated}
            quarter={shown.quarter}
            act={act}
            setView={setView}
            size={size}
            link={link}
          />
        </>
      )}
      <ReplyBar m={m} custom={custom} onBusy={onBusy} />
      {/* the downloads' link (a file made here, named) */}
      <a ref={link} className="viewer-download" hidden aria-hidden="true" tabIndex={-1} />
    </>
  );
}

const sizeOf = (img: HTMLImageElement): Size => ({ w: img.naturalWidth, h: img.naturalHeight });
