// The Navigateur, a personal app (openspec: add-browser-app): a site opened by its address — or a Google search of a
// text that is none — in a restricted frame (site-frame.ts: an http address opened in https first), the bar above it
// — Précédent and Suivant (its own stack of pages, history.ts; Alt+← / Alt+→ out of the field), the address field (AddressField: its protocol's pill as prefix, the bookmarks as suggestions), Recharger, Partager
// (the address in the chat), Signet —, its default background (BrowserHome) or the card of a site it can't show
// (BrowserFailure). The address followed while browsing, and a site refusing the frame seen, through the optional
// webNavigation permission (tracking.ts), asked at the first opening of an address; without it, a floating card says
// so and sharing is blocked (« Fermer » kept as `trackingCardHidden`, Partager brings it back). A site refusing frames
// shown anyway with the access to every site (bypass.ts), asked apart by its own floating card (SitesCard) — due once
// the tracking's request is answered or at the first refusal (`bypassOffered`), « Fermer » kept (`bypassCardHidden`)
// — and by the refused card's « Afficher quand même ». Its memory (useAppMemory, on the device, freed when the app
// closes): the stack of pages (its current entry: the last address), `asked`, those cards; the bookmarks are kept apart (bookmarks.ts), never freed.
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent } from 'react';
import { FRAME_NAME_PREFIX } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { cssVars, IconButton, Note } from '../../design';
import { hostOf, readAddress } from '../../lib/address';
import { useAppMemory } from '../apps/api';
import { appColor, appOf } from '../apps/registry';
import { useBookmarks, MAX_BOOKMARKS } from './bookmarks';
import { AddressField } from './AddressField';
import { BrowserFailure, BrowserHome } from './BrowserParts';
import { SitesCard, TrackingCard } from './BrowserNotices';
import { askBypass, bypassReady, useBypass } from './bypass';
import { canBack, canForward, EMPTY_STACK, readStack, type NavStack } from './history';
import { APP, askOnce, onOpenRequest } from './open';
import { useSiteFrame } from './site-frame';
import { usePanelTab, useTrackState } from './tracking';

/** The site's frame names itself: its sound is the Navigateur's (openspec add-sound-player, features/sound/bridge.ts). */
const FRAME_NAME = `${FRAME_NAME_PREFIX}${APP}`;
const SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-pointer-lock';
export const NO_TRACKING =
  'Autorise le suivi de navigation pour partager : sans lui, l’adresse affichée peut ne plus être celle de la page.';

/** Why « Partager » can't be used now (null: it can). */
export function shareBlocked(track: string, inRoom: boolean, shown: string | null, failed: boolean): string | null {
  if (track !== 'on') return NO_TRACKING;
  if (!inRoom) return 'Rejoins un salon pour partager une adresse.';
  return !shown || failed ? 'Ouvre un site pour partager son adresse.' : null;
}

export function BrowserApp() {
  const track = useTrackState(),
    tab = usePanelTab(),
    inRoom = useStore(s => !!s.room),
    bypass = useBypass(tab);
  // the access to every site: `none` where its rule can't be (out of a tab, out of the extension)
  const sites = track === 'none' ? 'none' : bypass ? 'on' : 'off';
  const [bookmarks, setBookmarks] = useBookmarks(),
    [kept, setHistory] = useAppMemory<NavStack>(APP, 'history', EMPTY_STACK),
    [asked, setAsked] = useAppMemory(APP, 'asked', false),
    [hidden, setHidden] = useAppMemory(APP, 'trackingCardHidden', false),
    [offered, setOffered] = useAppMemory(APP, 'bypassOffered', false),
    [sitesHidden, setSitesHidden] = useAppMemory(APP, 'bypassCardHidden', false);
  const [reloaded, setReloaded] = useState(0); // each Recharger: the address field shows the page's again
  const [recalled, setRecalled] = useState(false); // the card asked for by Partager, blocked
  const [message, setMessage] = useState<string | null>(null);
  const shareButton = useRef<HTMLButtonElement>(null),
    addressField = useRef<HTMLInputElement>(null);
  const history = readStack(kept);
  const { frame, shown, failure, begin, reload, go } = useSiteFrame({
    track,
    bypass,
    history,
    setHistory,
    onRefused: () => setOffered(true),
  });

  const open = (text: string): string | null => {
    const a = readAddress(text);
    if (!a) return null;
    if (!a.ok) {
      setMessage(a.error);
      return null;
    }
    void askOnce(asked, setAsked); // first: the click's gesture
    setMessage(null);
    begin(a.url, a.fallback);
    return a.url;
  };
  const requested = useEffectEvent((url: string, fallback: string | null) => {
    setMessage(null);
    begin(url, fallback);
  });
  useEffect(() => onOpenRequest(r => requested(r.url, r.fallback)), []);

  /** Asks for the access to every site (first in the click); given, its rule in place, a refused page opened again. */
  const allowSites = () => {
    const refused = failure?.kind === 'refused' ? failure.url : null;
    void askBypass().then(async on => {
      if (!on) return;
      if (tab !== null) await bypassReady(tab);
      if (refused) begin(refused, null);
    });
  };

  const why = shareBlocked(track, inRoom, shown, !!failure);
  const share = async () => {
    if (track !== 'on') {
      setHidden(false);
      return setRecalled(true);
    }
    if (why || !shown) return setMessage(why);
    const r = await request('chat:send', { text: shown, replyTo: null, mentions: [] });
    if (r.ok) useStore.getState().toast('Adresse partagée dans le chat', 'ok');
    else useStore.getState().fail(r.error);
  };
  const marked = !!shown && bookmarks.includes(shown);
  const mark = () => {
    if (!shown) return;
    setBookmarks(b => (b.includes(shown) ? b.filter(x => x !== shown) : [shown, ...b].slice(0, MAX_BOOKMARKS)));
  };
  const app = appOf(APP);
  // the card of a tracking missing: refused (once asked), or impossible here; hidden by « Fermer », until Partager
  const untracked = !!frame.src && (track === 'none' || (track === 'off' && asked));
  const card = track !== 'on' && ((untracked && !hidden) || recalled);
  const sitesCard = sites === 'off' && offered && !sitesHidden;
  const closeCard = () => {
    setHidden(true);
    setRecalled(false);
    shareButton.current?.focus();
  };
  const closeSites = () => {
    setSitesHidden(true);
    addressField.current?.focus();
  };
  // Alt+← / Alt+→ out of the address field (macOS moves word by word there): never the tab's own Back
  const keys = (e: KeyboardEvent) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target instanceof HTMLInputElement) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    go(e.key === 'ArrowLeft' ? -1 : 1);
  };
  const back = canBack(history),
    forward = canForward(history);

  return (
    <div className="browser" style={cssVars({ 'browser-tint': app ? appColor(app) : null })} onKeyDown={keys}>
      <div className="browser-bar">
        <IconButton
          icon="chevronLeft"
          label="Précédent"
          title="Page précédente (Alt+←)"
          tip
          aria-disabled={!back}
          onClick={() => go(-1)}
        />
        <IconButton
          icon="chevronRight"
          label="Suivant"
          title="Page suivante (Alt+→)"
          tip
          aria-disabled={!forward}
          onClick={() => go(1)}
        />
        <AddressField
          address={shown}
          bookmarks={bookmarks}
          onOpen={open}
          reset={reloaded}
          fieldRef={addressField}
          onRemove={url => setBookmarks(b => b.filter(x => x !== url))}
        />
        <IconButton
          icon="reset"
          label="Recharger"
          tip
          disabled={!frame.src}
          onClick={() => {
            setReloaded(n => n + 1);
            reload();
          }}
        />
        <IconButton
          icon="send"
          label="Partager dans le chat"
          title={why ?? 'Partager l’adresse dans le chat'}
          tip
          ref={shareButton}
          aria-disabled={why ? true : undefined}
          onClick={() => void share()}
        />
        <IconButton
          icon="bookmark"
          label={marked ? 'Retirer des signets' : 'Ajouter aux signets'}
          tip
          aria-pressed={marked}
          className={marked ? 'is-marked' : undefined}
          disabled={!shown}
          onClick={mark}
        />
      </div>
      {message && (
        <Note tone="alert" className="browser-message">
          {message}
        </Note>
      )}
      <div className="browser-stage">
        {!frame.src ? (
          <BrowserHome bookmarks={bookmarks} onOpen={url => void open(url)} />
        ) : failure ? (
          <BrowserFailure
            failure={failure}
            bypassOn={sites === 'on'}
            onRetry={reload}
            onBypass={sites === 'off' ? allowSites : undefined}
          />
        ) : (
          <iframe
            key={`${frame.n}-${track}`}
            className="browser-frame"
            name={FRAME_NAME}
            src={frame.src}
            title={`Site : ${hostOf(shown ?? frame.src)}`}
            sandbox={SANDBOX}
            referrerPolicy="no-referrer"
            allow="fullscreen; autoplay; clipboard-write; encrypted-media"
          />
        )}
        {(card || sitesCard) && (
          <div className="browser-notices">
            {card && (
              <TrackingCard
                track={track === 'none' ? 'none' : 'off'}
                focus={recalled}
                onAllow={() => void askOnce(false, setAsked)}
                onClose={closeCard}
              />
            )}
            {sitesCard && <SitesCard onAllow={allowSites} onClose={closeSites} />}
          </div>
        )}
      </div>
    </div>
  );
}
