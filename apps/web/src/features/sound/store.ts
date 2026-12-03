// The extension's sound (openspec add-sound-player, « Sources de son », « Lecteur dans l'en-tête », « Volume
// général »; design.md decisions 5 and 6): the sources that play, the header's player shown or not, and the settings
// kept on the device. A source (`MediaSource`) is an app's or an activity's: it registers (registerSource: the
// function returned unregisters it), says its state (updateSource) and takes play() and pause(); the Navigateur's sites
// register through the bridge (bridge.ts). The rules live here, not in a component: the player appears after a source
// has been audible for APPEAR_MS without a break (a short sound never shows it), stays while one plays (muted or not),
// and leaves LEAVE_MS after none plays (paused, ended or gone; `leavingAt` is that moment, drawn as a shrinking line).
// Play with everything paused resumes the source started last only.
import { create } from 'zustand';
import { DEFAULT_SOUND, toggleMute, withVolume, type MediaState, type SoundSettings } from '@slopesque/shared';
import { setOutputVolume } from '../../lib/sound-output';
import { saveSound } from './memory';

export interface SourceOwner {
  kind: 'app' | 'activity';
  id: string;
}
/** A sound source the header's player lists and drives. */
export interface MediaSource {
  /** Unique: 'frame:<document>' for a site's frame; an app's or activity's own name otherwise. */
  id: string;
  /** Its icon, colour and name: those of its app (registry) or activity. */
  owner: SourceOwner;
  /** What plays: plain text, rendered by React. */
  title: string;
  /** Where it plays: « Navigateur · youtube.com ». */
  detail: string;
  state: MediaState;
  /** A sound comes out now, at the page's level (the master volume changes nothing). */
  audible: boolean;
  /** When it last started playing (kept here; null: never). */
  startedAt: number | null;
  play(): void;
  pause(): void;
}
export type SourceInit = Omit<MediaSource, 'startedAt'>;
export type SourcePatch = Partial<Omit<MediaSource, 'id' | 'startedAt'>>;

export const APPEAR_MS = 3000;
export const LEAVE_MS = 20_000;

interface SoundStore {
  sources: readonly MediaSource[];
  shown: boolean;
  /** When the player leaves (Date.now() time; null: it stays, or is not shown). */
  leavingAt: number | null;
  settings: SoundSettings;
  /** The settings were read from the device (before: nothing is pushed to the sites). */
  loaded: boolean;
  registerSource(source: SourceInit): () => void;
  updateSource(id: string, patch: SourcePatch): void;
  unregister(id: string): void;
  /** The player's pause: every source that plays. */
  pauseAll(): void;
  /** The player's play, everything paused: the source started last. */
  resume(): void;
  setVolume(volume: number): void;
  toggleMute(): void;
  setPlayer(on: boolean): void;
  /** Settings read from the device, or changed elsewhere (not saved again). */
  loadSettings(s: SoundSettings): void;
}

const appear = new Map<string, ReturnType<typeof setTimeout>>();
let leave: ReturnType<typeof setTimeout> | null = null;
const same = (a: SoundSettings, b: SoundSettings) =>
  a.volume === b.volume && a.muted === b.muted && a.player === b.player;

/** The source to resume: the one started last (never started: the one registered last). */
export function latest(sources: readonly MediaSource[]): MediaSource | null {
  let best: MediaSource | null = null;
  for (const s of sources) if (!best || (s.startedAt ?? -1) >= (best.startedAt ?? -1)) best = s;
  return best;
}

export const useSound = create<SoundStore>((set, get) => {
  /** The timers after any change of the sources or of `shown`. */
  const reconcile = () => {
    const { sources, shown, leavingAt } = get();
    for (const [id, t] of appear)
      if (shown || !sources.some(s => s.id === id && s.audible && s.state === 'playing')) {
        clearTimeout(t);
        appear.delete(id);
      }
    if (!shown)
      for (const s of sources)
        if (s.audible && s.state === 'playing' && !appear.has(s.id))
          appear.set(
            s.id,
            setTimeout(() => {
              appear.delete(s.id);
              set({ shown: true });
              reconcile();
            }, APPEAR_MS),
          );
    if (!shown || sources.some(s => s.state === 'playing')) {
      if (leave) clearTimeout(leave);
      leave = null;
      if (leavingAt !== null) set({ leavingAt: null });
    } else if (!leave) {
      leave = setTimeout(() => {
        leave = null;
        set({ shown: false, leavingAt: null });
        reconcile();
      }, LEAVE_MS);
      set({ leavingAt: Date.now() + LEAVE_MS });
    }
  };
  const commit = (settings: SoundSettings) => {
    set({ settings });
    setOutputVolume(settings);
    saveSound(settings);
  };
  const unregister = (id: string) => {
    if (!get().sources.some(s => s.id === id)) return;
    set({ sources: get().sources.filter(s => s.id !== id) });
    reconcile();
  };
  return {
    sources: [],
    shown: false,
    leavingAt: null,
    settings: DEFAULT_SOUND,
    loaded: false,
    registerSource: source => {
      const startedAt = source.state === 'playing' ? Date.now() : null;
      set({ sources: [...get().sources.filter(s => s.id !== source.id), { ...source, startedAt }] });
      reconcile();
      return () => unregister(source.id);
    },
    updateSource: (id, patch) => {
      set({
        sources: get().sources.map(s =>
          s.id !== id
            ? s
            : {
                ...s,
                ...patch,
                startedAt: patch.state === 'playing' && s.state !== 'playing' ? Date.now() : s.startedAt,
              },
        ),
      });
      reconcile();
    },
    unregister,
    pauseAll: () => get().sources.forEach(s => s.state === 'playing' && s.pause()),
    resume: () => latest(get().sources.filter(s => s.state !== 'playing'))?.play(),
    setVolume: volume => commit(withVolume(get().settings, volume)),
    toggleMute: () => commit(toggleMute(get().settings)),
    setPlayer: player => commit({ ...get().settings, player }),
    loadSettings: s => {
      if (get().loaded && same(s, get().settings)) return;
      set({ settings: s, loaded: true });
      setOutputVolume(s);
    },
  };
});
