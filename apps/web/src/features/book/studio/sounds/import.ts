// A sound brought into the book (openspec add-book-app, book-app « Sons d'un livre »; spec F-170, F-171, F-175,
// T-270): the file read by the browser first (its length guesses its kind), then compressed to MP3 in the encoder's
// worker with its progress — cancellable —, kept as a file of the book, and added to its list; or put in place of a
// sound of the list (« Remplacer », « Qualité » — compressed again from the sound kept —), its pages keeping it.
// Brought in from the page turn's choice, it is chosen for it in the same step.
import { addSound, changeSound, choosePageTurn, newUlid, type Sound } from '@slopesque/book';
import { decodeSound, encodeSound, type DecodedSound, type EncodeOptions, type SoundQuality } from '../../sound';
import type { BookAssets } from '../assets';
import type { Session } from '../session/structure';
import { editPlan } from './model';

/** How a file is read and compressed (tests: a fake one). */
export interface SoundCodec {
  decode(file: Blob): Promise<DecodedSound>;
  encode(sound: DecodedSound, quality: SoundQuality, o: EncodeOptions): Promise<Uint8Array>;
}

export const BROWSER_CODEC: SoundCodec = { decode: decodeSound, encode: encodeSound };

/** What the import window was opened for: a new sound (`turn`: for the page turn, chosen for it once imported), one
 *  replaced by another file, one compressed again. */
export type SoundImport =
  | { kind: 'new'; file: File; turn?: boolean }
  | { kind: 'replace'; file: File; soundId: string }
  | { kind: 'quality'; soundId: string };

let asked = 0;

/** The import window opened (on the Sons tab, the properties shown). */
export function askImport(x: Session, what: SoundImport) {
  x.s.getState().set({ soundImport: { n: ++asked, what }, propsTab: 'sounds', propsOpen: true });
}

/** The name a file offers: its own, without its extension, its dashes and underscores as spaces, a capital first. */
export function nameOfFile(name: string): string {
  const bare = name
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return bare ? bare[0].toLocaleUpperCase('fr-FR') + bare.slice(1) : 'Son';
}

/** What the file fields take: the formats the spec names (F-170); the browser says if it reads them. */
export const SOUND_ACCEPT = 'audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.wav,.flac';

/** A dragged file a sound may come from, by the type the drag tells (its name is known only at the drop). */
export const isSoundType = (type: string) => type.startsWith('audio/');

/** The files a sound may come from: the types the browser names, or their extensions when it names none. */
export const isSoundFile = (f: File) => isSoundType(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i.test(f.name);

export interface Made {
  name: string;
  kind: Sound['kind'];
  quality: SoundQuality;
  /** A new sound chosen for the page turn in the same step. */
  turn?: boolean;
}

/** The sound compressed, kept as a file of the book and given to the plan; the sound as the book now has it. Rejects
 *  when cancelled (the signal's reason), when compression fails, or when the file can't be kept. */
export async function makeSound(
  x: Session,
  assets: BookAssets,
  codec: SoundCodec,
  decoded: DecodedSound,
  what: Made & { replace: string | null },
  o: EncodeOptions,
): Promise<Sound> {
  const mp3 = await codec.encode(decoded, what.quality, o);
  o.signal?.throwIfAborted();
  const assetId = await assets.put(new Blob([mp3 as Uint8Array<ArrayBuffer>], { type: 'audio/mpeg' }));
  if (!assetId) throw new Error('Le son n’a pas pu être gardé dans le livre.');
  o.signal?.throwIfAborted();
  const file = { assetId, durationS: decoded.durationS, bytes: mp3.byteLength, quality: what.quality };
  const name = what.name.trim().slice(0, 120) || 'Son';
  const id = what.replace;
  if (id) {
    editPlan(x, plan => changeSound(plan, id, { ...file, name }));
    const kept = x.s.getState().book.sound.sounds.find(s => s.id === id);
    if (!kept) throw new Error('Ce son n’est plus dans le livre.');
    return kept;
  }
  const sound: Sound = { id: newUlid(), name, kind: what.kind, volume: 1, ...file };
  editPlan(x, plan => (what.turn ? choosePageTurn(addSound(plan, sound), sound.id) : addSound(plan, sound)));
  return sound;
}
