// What the Sondage keeps in its app's memory (features/apps/api.ts, appSlot): its draft and its settings.
import { POLL_DURATIONS } from '@slopesque/shared';
import { appSlot } from '../apps/api';
import { isArrayOf, isBoolean, isFiniteNumber, isRecord, isString, orNull } from '../apps/guards';
import { FIRST_SETTINGS, type SendSettings } from './compose/send';
import { emptyDraft, type Draft } from './model';

export const APP = 'poll';

const KINDS: readonly unknown[] = ['choices', 'free', 'gradient'];

/** A draft read back: its rows named by `keys` (one per choice), a picture or none for each row. */
export function isDraft(v: unknown): v is Draft {
  return (
    isRecord(v) &&
    KINDS.includes(v.kind) &&
    isString(v.question) &&
    isArrayOf(isString)(v.choices) &&
    isArrayOf(isFiniteNumber)(v.keys) &&
    v.keys.length === v.choices.length &&
    isArrayOf(orNull(isRecord))(v.pics)
  );
}

export function isSendSettings(v: unknown): v is SendSettings {
  return (
    isRecord(v) && POLL_DURATIONS.some(d => d === v.seconds) && isBoolean(v.secret) && orNull(isFiniteNumber)(v.min)
  );
}

export const DRAFT = appSlot(APP, 'draft', emptyDraft(), isDraft);
export const SETTINGS = appSlot(APP, 'settings', FIRST_SETTINGS, isSendSettings);
