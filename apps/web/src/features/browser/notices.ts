// The Navigateur's floating cards and « Partager » (openspec: add-browser-app, decisions 3 and 12). The tracking's
// card: the tracking refused (once asked) or impossible here, a site open; « Fermer » kept (`trackingCardHidden`) until
// a blocked Partager calls it back. The card of the access to every site: due once the tracking's request is answered
// or at the first refusal (`bypassOffered`), « Fermer » kept (`bypassCardHidden`). The rule is `noticeCards` (pure);
// `useBrowserNotices` holds its memory (the app's, on the device) and its actions.
import { useState } from 'react';
import { useAppSlot } from '../apps/api';
import { ASKED, BYPASS_CARD_HIDDEN, BYPASS_OFFERED, TRACKING_CARD_HIDDEN } from './memory';
import { askOnce } from './open';
import type { TrackState } from './tracking';

export const NO_TRACKING =
  'Autorise le suivi de navigation pour partager : sans lui, l’adresse affichée peut ne plus être celle de la page.';

/** Why « Partager » can't be used now (null: it can). */
export function shareBlocked(track: string, inRoom: boolean, shown: string | null, failed: boolean): string | null {
  if (track !== 'on') return NO_TRACKING;
  if (!inRoom) return 'Rejoins un salon pour partager une adresse.';
  return !shown || failed ? 'Ouvre un site pour partager son adresse.' : null;
}

/** The access to every site: `none` where its rule can't be (out of a tab, out of the extension). */
export type SitesState = 'none' | 'off' | 'on';

export interface NoticeState {
  track: TrackState;
  sites: SitesState;
  /** A site is open in the frame. */
  framed: boolean;
  /** The tracking was asked. */
  asked: boolean;
  /** The tracking's card closed by « Fermer ». */
  hidden: boolean;
  /** The tracking's card called back by a blocked Partager. */
  recalled: boolean;
  /** The card of the access to every site is due. */
  offered: boolean;
  /** The card of the access to every site closed by « Fermer ». */
  sitesHidden: boolean;
}

/** Which floating cards show. */
export function noticeCards(s: NoticeState): { tracking: boolean; sites: boolean } {
  const untracked = s.framed && (s.track === 'none' || (s.track === 'off' && s.asked));
  return {
    tracking: s.track !== 'on' && ((untracked && !s.hidden) || s.recalled),
    sites: s.sites === 'off' && s.offered && !s.sitesHidden,
  };
}

export function useBrowserNotices(track: TrackState, sites: SitesState) {
  const [asked, setAsked] = useAppSlot(ASKED),
    [hidden, setHidden] = useAppSlot(TRACKING_CARD_HIDDEN),
    [offered, setOffered] = useAppSlot(BYPASS_OFFERED),
    [sitesHidden, setSitesHidden] = useAppSlot(BYPASS_CARD_HIDDEN);
  const [recalled, setRecalled] = useState(false);
  return {
    recalled,
    /** The cards shown, a site open in the frame or not. */
    cards: (framed: boolean) => noticeCards({ track, sites, framed, asked, hidden, recalled, offered, sitesHidden }),
    /** The tracking asked at the first opening of an address (in the click's gesture). */
    askFirst: () => void askOnce(asked, setAsked),
    /** The tracking asked by its card. */
    askTracking: () => void askOnce(false, setAsked),
    /** A blocked Partager: the tracking's card back. */
    recall: () => {
      setHidden(false);
      setRecalled(true);
    },
    closeTracking: () => {
      setHidden(true);
      setRecalled(false);
    },
    closeSites: () => setSitesHidden(true),
    /** A site refused the frame: the card of the access to every site is due. */
    onRefused: () => setOffered(true),
  };
}
