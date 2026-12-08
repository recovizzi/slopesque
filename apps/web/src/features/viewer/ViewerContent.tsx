// What the image viewer shows over its backdrop (openspec: add-image-viewer): the area (measured: everything is placed
// in its pixels), the picture and its view, the ✕ above the top right corner of the reference box, the actions under
// its bottom right corner and the pills in a column on the left edge — placed from the window only, never from the
// picture: the same for every picture, while it is zoomed or turned (it passes under them) —, the info box at the top left
// (measured: the ✕ never covers it), its source's windows at the bottom (the chat's reply bar). Keys + - 0 (outside a
// field) zoom in, out, back to rest.
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { usePlayers } from '../../app/players';
import { cssVars, IconButton } from '../../design';
import type { DownloadAs } from '../../lib/media-url';
import type { ReturnPath } from '../apps/open';
import { Controls } from './Controls';
import { drawName, editInDraw } from './draw';
import { InfoBox } from './InfoBox';
import {
  angleOf,
  clampPan,
  downloadName,
  fitPicture,
  places,
  rest,
  START,
  step,
  type Picture as Pic,
  type Size,
  type View,
} from './model';
import { Picture, type Act } from './Picture';

interface ViewerContentProps {
  pic: Pic;
  label: string;
  /** Who the picture is from (a member's id; null: a former player) and when (ms): the info box, the files' names. */
  author: string | null;
  at: number;
  /** The info box's text (null: none). */
  text: ReactNode;
  /** Dessin's return path for the pencil (null: none). */
  back: ReturnPath | null;
  /** The thumbnail it opened from. */
  from: Element | null;
  onClose: () => void;
  /** Its source's windows, at the bottom (the chat's reply bar). */
  children?: ReactNode;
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

/** The info box's right and bottom edges in the area, followed (its text, its name's length). */
function useInfoEdges() {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<{ right: number; bottom: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(() =>
      setEdges({ right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight }),
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, edges] as const;
}

export function ViewerContent({ pic, label, author, at, text, back, from, onClose, children }: ViewerContentProps) {
  const [areaRef, area] = useAreaSize();
  const [infoRef, info] = useInfoEdges();
  const [natural, setNatural] = useState<Size | null>(null);
  const [view, setView] = useState<View>(START);
  const link = useRef<HTMLAnchorElement>(null);
  const p = usePlayers();
  // the author's name as it is now (never « Toi »): the file's (with the picture's time) and the drawing's
  const named = p.members.get(author ?? '')?.name ?? null;
  const name = (ext: DownloadAs) => downloadName(named ?? '', at, ext);
  const size = natural ?? pic.size;
  const fit = size && area ? fitPicture(size, area, view.quarter) : null;
  const shown = fit && area ? clampPan(view, fit, area) : view;

  const act: Act = f => {
    if (size && area) setView(v => f(v, fitPicture(size, area, v.quarter), area));
  };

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

  const spots = area && size ? places(area, info) : null;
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
          onSize={s => setNatural(n => (n && n.w === s.w && n.h === s.h ? n : s))}
          from={from}
        />
      )}
      <InfoBox ref={infoRef} author={author} at={at} text={text} />
      {spots && fit && (
        <>
          <div className="viewer-close" style={cssVars({ x: spots.close.x, y: spots.close.y })}>
            <IconButton icon="close" label="Fermer" shape="round" tone="glass" tip onClick={onClose} />
          </div>
          <Controls
            pills={cssVars({ x: spots.pills.x, y: spots.pills.y })}
            actions={cssVars({ x: spots.actions.x, y: spots.actions.y })}
            pic={pic}
            angle={angleOf(shown)}
            act={act}
            setView={setView}
            size={size}
            name={name}
            link={link}
            onBrowser={onClose}
            onDraw={() => {
              const mine = p.isMe(author);
              void editInDraw(pic, angleOf(shown), { name: drawName(mine ? null : named, mine), back }, onClose);
            }}
          />
        </>
      )}
      {children}
      {/* the downloads' link (a file made here, named) */}
      <a ref={link} className="viewer-download" hidden aria-hidden="true" tabIndex={-1} />
    </>
  );
}

const sizeOf = (img: HTMLImageElement): Size => ({ w: img.naturalWidth, h: img.naturalHeight });
