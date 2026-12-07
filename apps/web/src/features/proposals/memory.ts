// What the Propositions keep in their app's memory (features/apps/api.ts, appSlot), per room: the draft being written,
// the draft of the edit open, and that edit.
import type { RichDoc } from '@slopesque/shared';
import { appSlot } from '../apps/api';
import { isFiniteNumber, isRecord, orNull } from '../apps/guards';
import { isDraft, isRichDoc } from '../richtext/draft-check';
import { emptyDraft, type Draft } from '../richtext/model';
import { APP } from './model';

/** The edit open: which proposition, when it was published, until when its save is accepted (ms, the server's clock),
 *  and its document as published (« Annuler » asks first once something changed). */
export interface Editing {
  id: number;
  at: number;
  until: number;
  original: RichDoc;
}

export const isEditing = (v: unknown): v is Editing =>
  isRecord(v) && isFiniteNumber(v.id) && isFiniteNumber(v.at) && isFiniteNumber(v.until) && isRichDoc(v.original);

export const DRAFT = appSlot<Draft>(APP, 'draft', emptyDraft(), isDraft);
export const EDIT_DRAFT = appSlot<Draft>(APP, 'edit-draft', emptyDraft(), isDraft);
export const EDITING = appSlot<Editing | null>(APP, 'editing', null, orNull(isEditing));
