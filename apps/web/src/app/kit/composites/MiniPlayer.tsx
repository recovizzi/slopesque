// ?kit: MiniPlayer — a sound of 1:05 paused at 0:12 (Play moves it on, the track goes anywhere), one not read yet.
import { useEffect, useState } from 'react';
import { MiniPlayer } from '../../../design';

export const title = 'MiniPlayer';
export const order = 62;

export default function MiniPlayerDemo() {
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(12);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPosition(p => (p + 0.25 >= 65 ? 0 : p + 0.25)), 250);
    return () => clearInterval(t);
  }, [playing]);
  return (
    <div className="kit-col">
      <MiniPlayer
        playing={playing}
        position={position}
        duration={65}
        label="Forêt.wav"
        onToggle={() => setPlaying(p => !p)}
        onSeek={setPosition}
      />
      <MiniPlayer
        playing={false}
        position={0}
        duration={0}
        label="Pluie.flac"
        disabled
        onToggle={() => undefined}
        onSeek={() => undefined}
      />
    </div>
  );
}
