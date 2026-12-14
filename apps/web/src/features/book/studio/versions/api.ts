// What the versions' views ask of the studio (openspec add-book-app, « Enregistrement et versions »): the studio
// implements it over its store (autosave flushed first, the book reopened after a restore); the views only call it.
import type { VersionInfo } from '../../storage';

export type { VersionInfo };

export interface VersionsApi {
  /** Newest first. */
  list(): Promise<VersionInfo[]>;
  cover(versionId: string): Promise<Blob | null>;
  /** The book saved now (pending changes first), then kept as a version (`name` empty: dated by the views). */
  save(name: string): Promise<VersionInfo>;
  /** A version of the current state kept first (the store does it), then the book replaced and reopened. */
  restore(versionId: string): Promise<void>;
  remove(versionId: string): Promise<void>;
  /** « Ouvrir en lecture » (the 3D preview): null until it comes — the button greyed with the tip « Arrive avec
   *  l'aperçu. ». */
  read: ((versionId: string) => void) | null;
}
