// The engine's numbers (F-107) in a line of the lab's side panel, read every half second: images drawn per second,
// the GPU's textures, the draw calls, the quality.
import { useEffect, useEffectEvent, useState } from 'react';
import type { BookEngine } from '@slopesque/book-reader';
import { engineNumbers } from '@slopesque/book-reader/lab';
import { Note } from '../../../design';

export const STATS_EVERY_MS = 500;

export function useEngineStats(engine: () => BookEngine | null): string {
  const [stats, setStats] = useState('');
  // read by the timer below: the getter may be a new function at each render of the lab, the timer must not restart
  const current = useEffectEvent(engine);
  useEffect(() => {
    let drawn = 0;
    let at = performance.now();
    const id = setInterval(() => {
      const e = current();
      if (!e) return;
      const now = performance.now();
      const fps = ((e.drawn - drawn) * 1000) / (now - at);
      drawn = e.drawn;
      at = now;
      const n = engineNumbers(e);
      setStats(`${fps.toFixed(0)} img/s · ${n.textureMb.toFixed(1)} Mo GPU · ${n.calls} appels · qualité ${n.quality}`);
    }, STATS_EVERY_MS);
    return () => clearInterval(id);
  }, []);
  return stats;
}

export function LabStats({ engine }: { engine: () => BookEngine | null }) {
  return <Note className="book-lab-stats">{useEngineStats(engine) || '…'}</Note>;
}
