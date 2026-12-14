// A book's sound in Slopesque's header player (spec « Le son des livres dans le lecteur de l'en-tête », « Un seul son
// du livre à la fois »; F-178b, T-276): while the preview or the listening of a sound of the list plays, it registers
// one source — Ma Petite Histoire's icon and name, « Ma Petite Histoire · <titre> », what plays (« Aperçu · ambiance
// Forêt ») —, its play and pause going through the book's audio (300 ms fades), `audible` while an ambience or an
// effect comes out: the header's own rules then show it after 3 s of sound (an effect alone never does) and let it go
// 20 s after. One book sound at a time in the panel: the one that starts pauses the other (its source stays, paused). The
// panel hidden or another app shown: fade, pause, the effects' queue emptied; it plays again by the play button only.
import { useSound, type SourceOwner } from '../../sound/store';

/** What a book's sound says and takes (the book's audio of the reader's engine; a listened sound of the list). */
export interface BookSoundPlayer {
  snapshot(): { started: boolean; paused: boolean; audible: boolean };
  play(): void;
  pause(by?: 'host' | 'away'): void;
  onChange(f: () => void): () => void;
}

export const BOOK_OWNER: SourceOwner = { kind: 'app', id: 'book' };
export const APP_NAME = 'Ma Petite Histoire';

export interface BookSource {
  /** The panel or the app away (true): fade and pause. Back (false): nothing, the play button resumes. */
  away(on: boolean): void;
  /** Fade, pause, and the source taken out. */
  dispose(): void;
}

/** The book sound playing now in the panel, paused when another starts. */
let holder: { yield(): void } | null = null;
let count = 0;

/** `title`: the book's; `detail`: what plays, read at each change. */
export function bookSource(player: BookSoundPlayer, o: { title: string; detail: () => string }): BookSource {
  const id = `book:${++count}`;
  const sound = useSound.getState;
  let registered = false;
  let disposed = false;
  const me = { yield: () => player.pause('host') };
  const fields = () => {
    const s = player.snapshot();
    const playing = s.started && !s.paused;
    return {
      title: `${APP_NAME} · ${o.title}`,
      detail: o.detail(),
      state: playing ? 'playing' : 'paused',
      audible: s.audible,
    } as const;
  };
  const sync = () => {
    if (disposed) return;
    const f = fields();
    if (f.state === 'playing' && holder !== me) {
      holder?.yield();
      holder = me;
    }
    if (registered) return sound().updateSource(id, f);
    if (f.state !== 'playing') return;
    registered = true;
    sound().registerSource({
      id,
      owner: BOOK_OWNER,
      ...f,
      play: () => player.play(),
      pause: () => player.pause('host'),
    });
  };
  const stop = player.onChange(sync);
  sync();
  return {
    away(on) {
      if (on) player.pause('away');
    },
    dispose() {
      if (disposed) return;
      player.pause('host');
      disposed = true;
      stop();
      if (registered) sound().unregister(id);
      if (holder === me) holder = null;
    },
  };
}
