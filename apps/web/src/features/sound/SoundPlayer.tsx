// The header's player (openspec add-sound-player, « La pastille du lecteur », « Volume général », « Ce qui joue »): a
// pill — the sound's bars, Play/Pause (one button; Play in the accent), the speaker (two waves, one under 50 %, crossed
// out in red when muted) — in the title's place (SoundSlot). Hovering Play/Pause (or ↓ on it) opens « Ce qui joue »;
// hovering the speaker (or its keyboard focus) unrolls the volume's vertical gauge under it (Tab goes from the speaker
// to the gauge). Both close a moment after the pointer leaves, on Escape or a click elsewhere. M mutes while the focus
// is in the player. The 20 s before it leaves: a thin line under the pill, shrinking (keyed by the moment it leaves).
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';
import { cls, Equalizer, Icon, Pressable, useDismiss, VolumeGauge, type IconName } from '../../design';
import { SoundMenu } from './SoundMenu';
import { useSound } from './store';

export const HOVER_MS = 250;
const speakerIcon = (volume: number, muted: boolean): IconName =>
  muted || volume === 0 ? 'volumeOff' : volume < 50 ? 'volumeLow' : 'volume';

/** Opened by hovering `ref` (after `openMs`), closed `HOVER_MS` after the pointer left it, on Escape or a click out. */
function useHoverOpen(ref: RefObject<HTMLDivElement | null>, openMs: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const later = (on: boolean, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(on), ms);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(false);
  };
  useDismiss(ref, close, open);
  return {
    open,
    setOpen: (on: boolean) => later(on, 0),
    hover: { onPointerEnter: () => later(true, openMs), onPointerLeave: () => later(false, HOVER_MS) },
  };
}

export function SoundPlayer() {
  const sources = useSound(s => s.sources),
    { volume, muted } = useSound(s => s.settings),
    leavingAt = useSound(s => s.leavingAt),
    { pauseAll, resume, toggleMute, setVolume } = useSound.getState();
  const playing = sources.some(s => s.state === 'playing'),
    many = sources.length > 1;
  const menuBox = useRef<HTMLDivElement>(null),
    gaugeBox = useRef<HTMLDivElement>(null);
  const menu = useHoverOpen(menuBox, HOVER_MS),
    gauge = useHoverOpen(gaugeBox, 0);
  const playLabel = playing ? (many ? 'Tout mettre en pause' : 'Mettre en pause') : 'Reprendre';
  const one = sources.length === 1 ? sources[0] : null;
  const keys = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== 'm' || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    toggleMute();
  };
  const leaveGauge = (e: FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget)) gauge.setOpen(false);
  };
  return (
    <div
      className={cls('snd-player', muted && 'is-muted', !playing && 'is-paused')}
      role="group"
      aria-label="Son de Slopesque"
      onKeyDown={keys}
    >
      <Equalizer className="snd-eq" on={playing} muted={muted} />
      <div className="snd-play-wrap" ref={menuBox} {...menu.hover}>
        <Pressable
          className="snd-btn snd-play"
          aria-label={playLabel}
          data-tip={one ? `${playLabel} — ${one.title}` : playLabel}
          aria-expanded={menu.open}
          disabled={!sources.length}
          onClick={() => (playing ? pauseAll() : resume())}
          onKeyDown={e => {
            if (e.key !== 'ArrowDown') return;
            e.preventDefault();
            menu.setOpen(true);
          }}
        >
          <Icon name={playing ? 'pause' : 'playSm'} />
        </Pressable>
        {menu.open && <SoundMenu />}
      </div>
      <div
        className="snd-volume"
        ref={gaugeBox}
        {...gauge.hover}
        onFocus={e => e.target.matches(':focus-visible') && gauge.setOpen(true)}
        onBlur={leaveGauge}
      >
        <Pressable
          className="snd-btn snd-mute"
          aria-label={muted ? 'Rétablir le son de Slopesque (M)' : 'Couper le son de Slopesque (M)'}
          aria-pressed={muted}
          onClick={toggleMute}
        >
          <Icon name={speakerIcon(volume, muted)} />
        </Pressable>
        {gauge.open && (
          <div className="snd-gauge-pop">
            <VolumeGauge
              className="snd-vgauge"
              label="Volume de Slopesque"
              value={volume}
              muted={muted}
              onChange={setVolume}
            />
          </div>
        )}
      </div>
      {leavingAt !== null && <span key={leavingAt} className="snd-idle" aria-hidden="true" />}
    </div>
  );
}
