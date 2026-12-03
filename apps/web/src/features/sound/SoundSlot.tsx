// The header's title and the player in one place (openspec add-sound-player, « Lecteur dans l'en-tête »; design.md
// decision 7): while the player is due (store.ts: `shown`, and the setting « Afficher le lecteur dans l'en-tête »), the
// title slides out to the left, THEN the player comes out of the left edge in its place; the reverse when it leaves.
// Phases of STEP_MS each (title → title-out → player-in → player, and player-out → title-in → title); the place's
// width follows the one shown (both measured, set as custom properties: no React state). Under
// prefers-reduced-motion, a fade (sound.css). The hidden one is inert.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cls } from '../../design';
import { SoundPlayer } from './SoundPlayer';
import { useSound } from './store';

export const STEP_MS = 180;
type Phase = 'title' | 'title-out' | 'player-in' | 'player' | 'player-out' | 'title-in';
const AFTER: Partial<Record<Phase, Phase>> = {
  'title-out': 'player-in',
  'player-in': 'player',
  'player-out': 'title-in',
  'title-in': 'title',
};
/** The phase the target (the player due or not) turns `p` into. */
export function turn(p: Phase, player: boolean): Phase {
  if (player) return p === 'title' || p === 'title-in' ? 'title-out' : p === 'player-out' ? 'player-in' : p;
  return p === 'player' || p === 'player-in' ? 'player-out' : p === 'title-out' ? 'title-in' : p;
}
const PLAYER_SIDE: readonly Phase[] = ['player-in', 'player', 'player-out'];

export function SoundSlot({ brand }: { brand: ReactNode }) {
  const due = useSound(s => s.shown && s.settings.player);
  const [anim, setAnim] = useState({ due, phase: (due ? 'player' : 'title') as Phase });
  if (anim.due !== due) setAnim({ due, phase: turn(anim.phase, due) }); // adjusted while rendering
  const phase = anim.phase;
  useEffect(() => {
    const next = AFTER[phase];
    if (!next) return;
    const t = setTimeout(() => setAnim(a => (a.phase === phase ? { ...a, phase: next } : a)), STEP_MS);
    return () => clearTimeout(t);
  }, [phase]);

  const slot = useRef<HTMLDivElement>(null),
    title = useRef<HTMLDivElement>(null),
    player = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [s, t, p] = [slot.current, title.current, player.current];
    if (!s || !t || !p) return;
    const measure = () => {
      s.style.setProperty('--snd-title-w', `${t.offsetWidth}px`);
      s.style.setProperty('--snd-player-w', `${p.offsetWidth}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(t);
    ro.observe(p);
    return () => ro.disconnect();
  }, []);
  const side = PLAYER_SIDE.includes(phase);
  return (
    <div ref={slot} className={cls('snd-slot', `is-${phase}`)}>
      <div ref={title} className="snd-slot-title" inert={side || undefined} aria-hidden={side || undefined}>
        {brand}
      </div>
      <div ref={player} className="snd-slot-player" inert={!side || undefined} aria-hidden={!side || undefined}>
        <SoundPlayer />
      </div>
    </div>
  );
}
