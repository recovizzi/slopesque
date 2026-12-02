// The Navigateur, a personal app (openspec: add-browser-app): a site opened by its address in a restricted frame, the
// bar above it — the address field (AddressField: its protocol's pill as prefix, the bookmarks as suggestions), Recharger,
// Partager (the address in the chat), Signet —, its default background (BrowserHome) or the card of a site it can't
// show (BrowserFailure). The address followed while browsing, and a site refusing the frame seen, through the optional
// webNavigation permission (tracking.ts), asked at the first opening of an address; without it, a note says so and
// sharing is blocked, said by a floating card over the site (TrackingCard; « Fermer » kept as `hidden`, Partager brings
// it back). Its memory (useAppMemory, on the device, freed when the app closes): the last address, `asked`, `hidden`; the bookmarks
// are kept apart (bookmarks.ts), never freed. A site refusing frames shown anyway, given the bypass (bypass.ts): a
// refusal met by a link followed inside the site (not matched by the rule) opens that address again, once.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { cssVars, IconButton, Note } from '../../design';
import { hostOf, protocolOf, readAddress } from '../../lib/address';
import { useAppMemory } from '../apps/api';
import { appColor, appOf } from '../apps/registry';
import { useBookmarks, MAX_BOOKMARKS } from './bookmarks';
import { AddressField } from './AddressField';
import { BrowserFailure, BrowserHome, type Failure } from './BrowserParts';
import { TrackingCard } from './TrackingCard';
import { askBypass, useBypass } from './bypass';
import { APP, askOnce, onOpenRequest } from './open';
import { secureAbove, usePanelTab, useTrackState, watchFrame } from './tracking';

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
    inRoom = useStore(s => !!s.room),
    bypass = useBypass(usePanelTab());
  const retried = useRef<string | null>(null); // the address opened again after a refusal
  const [bookmarks, setBookmarks] = useBookmarks(),
    [last, setLast] = useAppMemory<string | null>(APP, 'url', null),
    [asked, setAsked] = useAppMemory(APP, 'asked', false),
    [hidden, setHidden] = useAppMemory(APP, 'trackingCardHidden', false);
  const [reloaded, setReloaded] = useState(0); // each Recharger: the address field shows the page's again
  const [recalled, setRecalled] = useState(false); // the card asked for by Partager, blocked
  const shareButton = useRef<HTMLButtonElement>(null);
  // the frame: its address as given (a new one, or Recharger: made again, `n`); `shown`: the page's, followed
  const [frame, setFrame] = useState(() => ({ src: last, n: 0 })),
    [shown, setShown] = useState(last),
    [failure, setFailure] = useState<Failure | null>(null),
    [message, setMessage] = useState<string | null>(null);
  const watcher = useRef<ReturnType<typeof watchFrame> | null>(null);

  const load = (url: string) => {
    setMessage(null);
    setShown(url);
    setLast(url);
    watcher.current?.expect(url);
    setFrame(f => ({ src: url, n: f.n + 1 }));
    // a page http under an https one: blocked by the browser, said at once when the page above is known (Chrome)
    const above = 'ancestorOrigins' in location;
    setFailure(above && protocolOf(url) === 'http' && secureAbove() ? { kind: 'mixed', url, detail: '' } : null);
  };
  const open = (text: string): string | null => {
    const a = readAddress(text);
    if (!a) return null;
    if (!a.ok) {
      setMessage(a.error);
      return null;
    }
    void askOnce(asked, setAsked); // first: the click's gesture
    load(a.url);
    return a.url;
  };

  const followed = useEffectEvent((url: string) => {
    retried.current = null;
    setShown(url);
    setLast(url);
    setFailure(null);
  });
  const failed = useEffectEvent((f: Failure) => {
    if (f.kind !== 'refused' || !bypass || retried.current === f.url) return setFailure(f);
    retried.current = f.url; // reached by a link inside the site, or before the rule was in place: opened by the panel
    load(f.url);
  });
  const given = useEffectEvent(() => frame.src);
  useEffect(() => {
    if (track !== 'on') return;
    const w = watchFrame({ url: followed, error: (kind, url, detail) => failed({ kind, url, detail }) });
    const src = given();
    if (src) w.expect(src);
    watcher.current = w;
    return () => {
      w.stop();
      watcher.current = null;
    };
  }, [track]);
  const requested = useEffectEvent((url: string) => load(url));
  useEffect(() => onOpenRequest(url => requested(url)), []);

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
  const reload = () => {
    setReloaded(n => n + 1);
    load(shown ?? frame.src ?? '');
  };
  const app = appOf(APP);
  // the card of a tracking missing: refused (once asked), or impossible here; hidden by « Fermer », until Partager
  const untracked = !!frame.src && (track === 'none' || (track === 'off' && asked));
  const card = track !== 'on' && ((untracked && !hidden) || recalled);
  const closeCard = () => {
    setHidden(true);
    setRecalled(false);
    shareButton.current?.focus();
  };

  return (
    <div className="browser" style={cssVars({ 'browser-tint': app ? appColor(app) : null })}>
      <div className="browser-bar">
        <AddressField
          address={shown}
          bookmarks={bookmarks}
          onOpen={open}
          reset={reloaded}
          onRemove={url => setBookmarks(b => b.filter(x => x !== url))}
        />
        <IconButton icon="reset" label="Recharger" tip disabled={!frame.src} onClick={reload} />
        <IconButton
          icon="send"
          label="Partager dans le chat"
          title={why ?? 'Partager l’adresse dans le chat'}
          tip
          ref={shareButton}
          aria-disabled={why ? true : undefined}
          className={why ? 'is-blocked' : undefined}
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
            onRetry={reload}
            onBypass={bypass || track !== 'on' ? undefined : () => void askBypass().then(on => on && reload())}
          />
        ) : (
          <iframe
            key={`${frame.n}-${track}`}
            className="browser-frame"
            src={frame.src}
            title={`Site : ${hostOf(shown ?? frame.src)}`}
            sandbox={SANDBOX}
            referrerPolicy="no-referrer"
            allow="fullscreen; autoplay; clipboard-write"
          />
        )}
        {card && (
          <TrackingCard
            track={track === 'none' ? 'none' : 'off'}
            focus={recalled}
            onAllow={() => void askOnce(false, setAsked)}
            onClose={closeCard}
          />
        )}
      </div>
    </div>
  );
}
