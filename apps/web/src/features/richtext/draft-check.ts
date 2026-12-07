// The checks of a draft read back from an app's memory (apps/api.ts, appSlot) — the Texte riche's and the Propositions'
// own. Shallow: the document's structure is the editor's to repair; this only keeps what could not be rendered out.
import { isArrayOf, isRecord, isString, orNull } from '../apps/guards';
import type { Draft } from './model';

const isBlock = (v: unknown): v is Record<string, unknown> => isRecord(v) && isString(v.type);

/** A document: its version, its title, its blocks (each one typed). */
export const isRichDoc = (v: unknown): v is Draft['doc'] =>
  isRecord(v) && v.v === 1 && isString(v.title) && isArrayOf(isBlock)(v.content);

/** A draft: the document, and the pictures its media show by `ref` (null: gone). */
export const isDraft = (v: unknown): v is Draft =>
  isRecord(v) && isRichDoc(v.doc) && isRecord(v.pictures) && Object.values(v.pictures).every(orNull(isRecord));
