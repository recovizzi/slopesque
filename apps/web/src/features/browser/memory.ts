// What the Navigateur keeps in its app's memory (features/apps/api.ts, appSlot), each value declared once.
import { isBoolean } from '../apps/guards';
import { appSlot } from '../apps/api';
import { EMPTY_STACK, isNavStack } from './history';

export const APP = 'web';

export const HISTORY = appSlot(APP, 'history', EMPTY_STACK, isNavStack);
/** The tracking permission was asked (once while the app is open). */
export const ASKED = appSlot(APP, 'asked', false, isBoolean);
export const TRACKING_CARD_HIDDEN = appSlot(APP, 'trackingCardHidden', false, isBoolean);
/** The card of the access to every site is due. */
export const BYPASS_OFFERED = appSlot(APP, 'bypassOffered', false, isBoolean);
export const BYPASS_CARD_HIDDEN = appSlot(APP, 'bypassCardHidden', false, isBoolean);
