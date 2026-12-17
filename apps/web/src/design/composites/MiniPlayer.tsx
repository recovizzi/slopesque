// A small player's controls (`.mini-player`), on one line: Play / Pause, the position on a track (move it to go
// there), and « 0:12 / 1:05 ». It plays nothing itself: its host owns the sound (an <audio>, Web Audio) and gives its
// state; the piece only says it and asks.
//   playing   the sound plays (the button says Pause)
//   position  where it is, seconds; duration  its length, seconds (0: not known yet — the track waits)
//   label     what is played (« Forêt.wav »): the button's name (« Écouter Forêt.wav ») and the track's
//   onToggle  Play / Pause pressed; onSeek(seconds)  the track moved
// Classes: `.mini-player`, `.mini-player-track`, `.mini-player-time`.
import { formatDuration } from '../../lib/time';
import { cls } from '../cls';
import { IconButton } from '../primitives/IconButton';
import { Range } from '../primitives/Range';

export interface MiniPlayerProps {
  playing: boolean;
  position: number;
  duration: number;
  label: string;
  disabled?: boolean;
  className?: string;
  onToggle(): void;
  onSeek(seconds: number): void;
}

/** « 0:12 » (a position rounds down, a length up: a sound of 1.2 s lasts « 0:02 »). */
const time = (s: number, round: 'up' | 'down') => formatDuration(s * 1000, 'short', { round });

export function MiniPlayer({
  playing,
  position,
  duration,
  label,
  disabled,
  className,
  onToggle,
  onSeek,
}: MiniPlayerProps) {
  const at = Math.min(Math.max(0, position), duration);
  return (
    <div className={cls('mini-player', className)} role="group" aria-label={`Lecteur : ${label}`}>
      <IconButton
        icon={playing ? 'pause' : 'playSm'}
        size="sm"
        shape="round"
        label={playing ? `Mettre en pause ${label}` : `Écouter ${label}`}
        disabled={disabled}
        onClick={onToggle}
      />
      <Range
        className="mini-player-track"
        aria-label={`Position dans ${label}`}
        aria-valuetext={`${time(at, 'down')} sur ${time(duration, 'up')}`}
        min={0}
        max={duration || 1}
        step="any"
        value={at}
        disabled={disabled || !duration}
        onChange={onSeek}
      />
      <span className="mini-player-time">
        {time(at, 'down')} / {time(duration, 'up')}
      </span>
    </div>
  );
}
