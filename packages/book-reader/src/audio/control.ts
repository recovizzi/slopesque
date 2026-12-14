// The reader's sound control (spec « Commande du son », F-176, F-176c): one speaker, like the one of Slopesque's header
// player — hovering it (or its keyboard focus) unrolls the vertical gauge of the book's volume, a click mutes or
// unmutes, `M` too; its icon follows (crossed when muted or at 0, one wave under 50 %, two above). Until the sound has
// started, it blinks and its first click (or `M`) starts the sound instead. By touch: a first tap opens the gauge, a
// tap on the speaker with the gauge open mutes. Plain DOM: the reader has no React; any host may mount it.
import { word, type Lang } from '../i18n.js';
import type { AudioSnapshot } from './types.js';

/** What the control drives (a `BookAudio`). */
export interface SoundTarget {
  snapshot(): AudioSnapshot;
  start(): void;
  setVolume(v: number): void;
  setMuted(on: boolean): void;
  onChange(f: () => void): () => void;
}

/** The gauge closes this long after the pointer left (as in the header's player). */
export const HOVER_MS = 250;

export type SpeakerLook = 'off' | 'low' | 'high';
export const speakerLook = (volume: number, muted: boolean): SpeakerLook =>
  muted || volume === 0 ? 'off' : volume < 0.5 ? 'low' : 'high';

const NS = 'http://www.w3.org/2000/svg';
const PATHS: Record<SpeakerLook, string[]> = {
  off: ['M2 6h3l4-3.5v11L5 10H2z', 'M11 5.5l4 5M15 5.5l-4 5'],
  low: ['M2 6h3l4-3.5v11L5 10H2z', 'M11 5.8a3 3 0 0 1 0 4.4'],
  high: ['M2 6h3l4-3.5v11L5 10H2z', 'M11 5.8a3 3 0 0 1 0 4.4', 'M12.8 3.8a6 6 0 0 1 0 8.4'],
};

function speaker(look: SpeakerLook): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('aria-hidden', 'true');
  PATHS[look].forEach((d, i) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', i === 0 ? 'currentColor' : 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.5');
    p.setAttribute('stroke-linecap', 'round');
    svg.append(p);
  });
  return svg;
}

export interface SoundControl {
  readonly element: HTMLElement;
  dispose(): void;
}

/** `keys`: where `M` is listened to (the reader's window, the preview's frame). */
export function mountSoundControl(lang: Lang, audio: SoundTarget, keys: HTMLElement | Window | null): SoundControl {
  const box = document.createElement('div');
  box.className = 'mph-sound';
  const icon = document.createElement('button');
  icon.type = 'button';
  icon.className = 'mph-button mph-sound-icon';
  const pop = document.createElement('div');
  pop.className = 'mph-gauge';
  pop.hidden = true;
  const range = document.createElement('input');
  range.type = 'range';
  range.className = 'mph-gauge-input';
  range.min = '0';
  range.max = '100';
  range.step = '1';
  range.setAttribute('aria-label', word(lang, 'volume'));
  range.setAttribute('aria-orientation', 'vertical');
  pop.append(range);
  box.append(icon, pop);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let touch = false;
  const open = (on: boolean, ms = 0) => {
    if (timer) clearTimeout(timer);
    timer = ms ? setTimeout(() => open(on), ms) : null;
    if (!ms) pop.hidden = !on;
  };
  const show = () => {
    const s = audio.snapshot();
    const look = speakerLook(s.volume, s.muted);
    box.dataset.state = !s.started ? 'waiting' : s.muted ? 'muted' : 'on';
    box.dataset.look = look;
    icon.replaceChildren(speaker(look));
    const label = !s.started ? word(lang, 'startSound') : word(lang, s.muted ? 'unmute' : 'mute');
    icon.title = s.started ? `${label} (M)` : label;
    icon.setAttribute('aria-label', icon.title);
    icon.setAttribute('aria-pressed', String(s.started && s.muted));
    const v = String(Math.round(s.volume * 100));
    if (range.value !== v) range.value = v;
    range.setAttribute('aria-valuetext', `${v} %`);
  };
  const toggle = () => {
    const s = audio.snapshot();
    if (!s.started) audio.start();
    else audio.setMuted(!s.muted);
  };
  const press = (e: PointerEvent) => (touch = e.pointerType === 'touch');
  const click = () => {
    if (touch && pop.hidden) {
      open(true);
      if (!audio.snapshot().started) audio.start();
      return;
    }
    toggle();
  };
  const enter = (e: PointerEvent) => e.pointerType !== 'touch' && open(true);
  const leave = (e: PointerEvent) => e.pointerType !== 'touch' && open(false, HOVER_MS);
  const focus = (e: FocusEvent) => e.target instanceof Element && e.target.matches(':focus-visible') && open(true);
  const blur = (e: FocusEvent) => !(e.relatedTarget instanceof Node && box.contains(e.relatedTarget)) && open(false);
  const input = () => {
    const v = Number(range.value) / 100;
    if (!audio.snapshot().started) audio.start();
    audio.setVolume(v);
    if (v > 0 && audio.snapshot().muted) audio.setMuted(false);
  };
  const key = (e: Event) => {
    if (!(e instanceof KeyboardEvent) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !pop.hidden) return open(false);
    if (e.key.toLowerCase() !== 'm') return;
    e.preventDefault();
    toggle();
  };
  const outside = (e: PointerEvent) => !(e.target instanceof Node && box.contains(e.target)) && open(false);
  icon.addEventListener('pointerdown', press);
  icon.addEventListener('click', click);
  box.addEventListener('pointerenter', enter);
  box.addEventListener('pointerleave', leave);
  box.addEventListener('focusin', focus);
  box.addEventListener('focusout', blur);
  range.addEventListener('input', input);
  keys?.addEventListener('keydown', key);
  document.addEventListener('pointerdown', outside);
  const stop = audio.onChange(show);
  show();
  return {
    element: box,
    dispose() {
      if (timer) clearTimeout(timer);
      stop();
      keys?.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
      box.remove();
    },
  };
}
