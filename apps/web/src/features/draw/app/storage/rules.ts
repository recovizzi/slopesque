// The rules of Dessin's projects on the device (openspec add-draw-app, draw-app « Projets sur l'appareil », design.md
// § 11): 10 projects at most (the 11th asks to delete one, the least recently opened proposed: never silent), each
// one deleted 30 days after its last OPENING, 40 MB at most per project. Pure: the stores (device.ts, memory.ts) and
// the home apply them.
import { PROJECT_BYTES } from '@slopesque/draw';

export const MAX_PROJECTS = 10;
export const KEEP_DAYS = 30;
export const DAY_MS = 24 * 60 * 60 * 1000;
export const KEEP_MS = KEEP_DAYS * DAY_MS;
/** The model's limit (the profile's `limits.projectBytes`): the editor refuses an import past it, a save too. */
export const MAX_PROJECT_BYTES = PROJECT_BYTES;
/** Under this many days left, the home says it in orange. */
export const SOON_DAYS = 7;

/** A project as the home lists it: its data, never its document. */
export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  /** Its last opening (the 30 days count from it; never moved by a save). */
  openedAt: number;
  savedAt: number;
  /** The document's JSON, its kept undo steps and their blobs (the thumbnail apart). */
  bytes: number;
  layers: number;
  animated: boolean;
}
export interface ProjectSummary extends ProjectMeta {
  /** The preview (a WebP, 256 px; an animation's first frame), null before the editor made one. */
  thumb: Blob | null;
  /** The preview shows the last save (else the editor makes it again, once, at the project's next opening). */
  fresh: boolean;
}

/** Past its 30 days after the last opening, at `now`. */
export const expired = (p: Pick<ProjectMeta, 'openedAt'>, now: number) => now - p.openedAt >= KEEP_MS;

/** Whole days left before the project is deleted (« supprimé dans 27 j »), 0 at the last one. */
export const daysLeft = (p: Pick<ProjectMeta, 'openedAt'>, now: number) =>
  Math.max(0, Math.ceil((p.openedAt + KEEP_MS - now) / DAY_MS));

/** The most recently opened first (the home's order). */
export const byOpening = <T extends Pick<ProjectMeta, 'openedAt'>>(list: readonly T[]) =>
  [...list].sort((a, b) => b.openedAt - a.openedAt);

/** The project proposed for deletion when the 10 are taken: the least recently opened. */
export const leastRecent = <T extends Pick<ProjectMeta, 'openedAt'>>(list: readonly T[]): T | null =>
  byOpening(list).at(-1) ?? null;

/** Room for one more project. */
export const hasRoom = (count: number) => count < MAX_PROJECTS;

/** Why storing failed, said as is to the player (the editor's saving state, the home). */
export type StorageFailure = 'quota' | 'too-big' | 'full' | 'gone' | 'broken';
export class StorageError extends Error {
  constructor(readonly failure: StorageFailure) {
    super(STORAGE_ERRORS[failure]);
    this.name = 'StorageError';
  }
}
export const STORAGE_ERRORS: Record<StorageFailure, string> = {
  quota: 'Plus de place sur cet appareil : supprime un projet.',
  'too-big': 'Ce projet dépasse 40 Mo.',
  full: '10 projets au plus : supprime-en un.',
  gone: 'Ce projet n’est plus sur cet appareil.',
  broken: 'L’enregistrement a échoué.',
};
/** Said after a failure's reason when « Fermer » could not save: the editor stays open. */
export const CLOSE_AGAIN = 'Fermer encore quitte sans ces changements.';
/** Said before a failure's reason when the editor went without its last changes saved. */
export const LOST = 'Les derniers changements ne sont pas enregistrés.';
/** The one message for working in memory only (no IndexedDB: a private window). */
export const MEMORY_ONLY = 'Pas de stockage sur cet appareil : télécharge ton dessin pour le garder.';

/** Any failure of the stores, as a StorageError (a full disk: `QuotaExceededError`). */
export function asStorageError(e: unknown): StorageError {
  if (e instanceof StorageError) return e;
  const name = e instanceof Error || e instanceof DOMException ? e.name : '';
  return new StorageError(name === 'QuotaExceededError' ? 'quota' : 'broken');
}
