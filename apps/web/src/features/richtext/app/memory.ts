// What the Texte riche keeps in its app's memory (features/apps/api.ts, appSlot): the draft being written, the draft set
// aside while a document sent is edited, and that edit.
import type { RichDoc } from '@slopesque/shared';
import { appSlot } from '../../apps/api';
import { isFiniteNumber, isRecord, isString, orNull } from '../../apps/guards';
import { isDraft, isRichDoc } from '../draft-check';
import { APP, emptyDraft, type Draft } from '../model';

/** The document being edited: its room and message, when it was sent, until when its save is accepted (ms, the
 *  server's clock). */
export interface DocEditing {
  room: string;
  id: number;
  at: number;
  until: number;
  /** The document as sent (« Annuler » asks first once it changed). */
  original: RichDoc;
}

export const isDocEditing = (v: unknown): v is DocEditing =>
  isRecord(v) &&
  isString(v.room) &&
  isFiniteNumber(v.id) &&
  isFiniteNumber(v.at) &&
  isFiniteNumber(v.until) &&
  isRichDoc(v.original);

export const DRAFT = appSlot<Draft>(APP, 'draft', emptyDraft(), isDraft);
export const ASIDE = appSlot<Draft | null>(APP, 'aside', null, orNull(isDraft));
export const EDITING = appSlot<DocEditing | null>(APP, 'editing', null, orNull(isDocEditing));
