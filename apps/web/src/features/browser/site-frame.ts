// The Navigateur's site frame (openspec: add-browser-app): its address as given (a new one, or Recharger: made again,
// `n`), the page's address as followed (`shown`, through the tracking: tracking.ts), and its failure card. An address
// is opened with its http fallback (lib/address.ts); each failure seen gives the next step (attempt.ts): the page
// opened again (the bypass given), the fallback tried, or the card. Without the tracking no failure is seen: no
// fallback (the https address alone). `onRefused`: a refusal shown (the access to every site then offered).
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { protocolOf } from '../../lib/address';
import { afterFailure, NO_ATTEMPT, type Attempt, type Failure, type Seen } from './attempt';
import { secureAbove, watchFrame, type TrackState } from './tracking';

interface Options {
  track: TrackState;
  bypass: boolean;
  /** The last address (the app's memory), opened again at first; `remember` keeps the new one. */
  last: string | null;
  remember: (url: string) => void;
  onRefused: () => void;
}

export function useSiteFrame({ track, bypass, last, remember, onRefused }: Options) {
  const [frame, setFrame] = useState(() => ({ src: last, n: 0 })),
    [shown, setShown] = useState(last),
    [failure, setFailure] = useState<Failure | null>(null);
  const watcher = useRef<ReturnType<typeof watchFrame> | null>(null),
    retried = useRef<string | null>(null), // the address opened again after a refusal
    attempt = useRef<Attempt>(NO_ATTEMPT);

  const step = (seen: Seen) => {
    const { next, attempt: at } = afterFailure(seen, attempt.current, retried.current, bypass);
    attempt.current = at;
    if ('reopen' in next) {
      retried.current = next.reopen; // reached by a link inside the site, or before the rule was in place
      load(next.reopen);
    } else if ('load' in next) load(next.load);
    else {
      setShown(next.show.url); // the address failed (the https one when its refusal is shown after the http try)
      remember(next.show.url);
      setFailure(next.show);
      if (next.show.kind === 'refused') onRefused();
    }
  };
  const load = (url: string) => {
    setShown(url);
    remember(url);
    watcher.current?.expect(url);
    setFrame(f => ({ src: url, n: f.n + 1 }));
    setFailure(null);
    // a page http under an https one: blocked by the browser, said at once when the page above is known (Chrome)
    if ('ancestorOrigins' in location && protocolOf(url) === 'http' && secureAbove())
      step({ kind: 'mixed', url, detail: '' });
  };
  /** Opens `url`, `fallback` tried when it fails (only seen with the tracking). */
  const begin = (url: string, fallback: string | null) => {
    retried.current = null;
    attempt.current = { fallback: track === 'on' ? fallback : null, first: null };
    load(url);
  };

  const followed = useEffectEvent((url: string) => {
    retried.current = null;
    attempt.current = NO_ATTEMPT; // loaded: no fallback any more
    setShown(url);
    remember(url);
    setFailure(null);
  });
  const failed = useEffectEvent((seen: Seen) => step(seen));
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

  /** Recharger, Réessayer: the page shown opened again (its frame made again). */
  const reload = () => {
    retried.current = null;
    load(shown ?? frame.src ?? '');
  };
  return { frame, shown, failure, begin, reload };
}
