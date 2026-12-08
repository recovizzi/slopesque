// The visual effects of /effet (openspec: chat-activity, Effets visuels), as they arrive from the server (its « effect »
// channel): each played on the layer over the game area. A new effect: a function of (layer, effect) here.
import type { EffectView, RoomState } from '@slopesque/shared';
import { confetti } from './confetti';
import { firework } from './firework';
import { reducedMotion } from '../lib/motion';
import { FxLayer, type Who } from './layer';
import { screamer, still } from './screamer';
import { hammer } from './hammer';
import { hit } from './hit';
import { tomato } from './tomato';

let layer: FxLayer | null = null;
/** The room as it is now (read again on every frame: a player may sit elsewhere meanwhile). */
let roomNow: () => RoomState | null = () => null;

/** His place at a card table, when the game is a card game and he sits there (his photo on the table). */
function seatAvatar(user: string) {
  const room = roomNow();
  if (room?.activity.activity !== 'cards') return null;
  const seat = room.cards.seats.find(s => s.player === user);
  const el = seat ? document.querySelector<HTMLElement>(`.cg-seat[data-seat="${CSS.escape(seat.id)}"] .avatar`) : null;
  return el && el.offsetParent !== null && el.getBoundingClientRect().width > 0 ? el : null;
}

const STILL: Record<EffectView['kind'], string> = {
  firework: '🎆',
  confetti: '🎊',
  hit: '🤜💥',
  tomato: '🍅',
  hammer: '🔨',
  screamer: '😱',
};

/** How each kind of effect plays: a new kind is a new line here (the type says so). `who`: the target, when there is one. */
const PLAY: Record<EffectView['kind'], (layer: FxLayer, e: EffectView, who: Who | null) => void> = {
  firework: layer => void firework(layer),
  confetti: (layer, e) => void confetti(layer, e.hue),
  screamer: (layer, e) => e.picture && void screamer(layer, e.picture),
  hit: (layer, _, who) => who && void hit(layer, who),
  tomato: (layer, _, who) => who && void tomato(layer, who),
  hammer: (layer, _, who) => who && void hammer(layer, who),
};

/** Plays an effect on the layer (`room`: where the room is now, read when the effect looks for a player's place). */
export function playEffect(e: EffectView, room: () => RoomState | null) {
  roomNow = room;
  const now = room();
  if (!now) return;
  layer ??= new FxLayer(seatAvatar);
  const m = e.target ? now.members.find(x => x.id === e.target) : null;
  const who: Who | null = m ? { id: m.id, name: m.name, hue: m.hue, photo: m.photo } : null;
  if (reducedMotion()) {
    void still(layer, e.kind === 'screamer' && e.picture?.kind === 'emoji' ? e.picture.src : STILL[e.kind]);
    return;
  }
  PLAY[e.kind](layer, e, who);
}
