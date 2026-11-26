// The Trou du cul: the round as a seat sees it. (Its intents are the common table's: cards:deal, cards:play, cards:pass.)
import type { Tdc } from '@slopesque/engines';

/** The Trou du cul's round as a seat sees it (engines' tdcView: the others' hands as backs, hidden cards with r = 0). */
export type TdcRoundView = ReturnType<typeof Tdc.tdcView>;
