// The Navigateur's site frame (openspec: add-browser-app): its address as given (a new one, Recharger, Précédent,
// Suivant: made again, `n` — never a navigation of the frame, which would add an entry to the tab's history: design.md,
// decision 14), the page's address as followed (the current entry of the app's stack, history.ts, through the tracking:
// tracking.ts), and its failure card. An address is opened with its http fallback (lib/address.ts); each failure seen
// gives the next step (attempt.ts): the page opened again (the bypass given), the fallback tried, or the card. Without
// the tracking no failure is seen: no fallback (the https address alone), and no page the site goes to is stacked.
// `onRefused`: a refusal shown (the access to every site then offered).
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { protocolOf } from '../../lib/address';
import type { SetMemory } from '../apps/api';
import { afterFailure, NO_ATTEMPT, type Attempt, type Failure, type Seen } from './attempt';
import { current, follow, moveBy, push, replace, type Move, type NavStack } from './history';
import { secureAbove, watchFrame, type TrackState } from './tracking';

interface Options {
  track: TrackState;
  bypass: boolean;
  /** The stack of pages (the app's memory): its current entry opened again at first, then kept up to date. */
  history: NavStack;
  setHistory: SetMemory<NavStack>;
  onRefused: () => void;
}

export function useSiteFrame({ track, bypass, history, setHistory, onRefused }: Options) {
  const [frame, setFrame] = useState(() => ({ src: current(history), n: 0 })),
    [failure, setFailure] = useState<Failure | null>(null);
  const shown = current(history);
  const watcher = useRef<ReturnType<typeof watchFrame> | null>(null),
    retried = useRef<string | null>(null), // the address opened again after a refusal
    attempt = useRef<Attempt>(NO_ATTEMPT),
    // the frame just given its address: its first page (or failure) is the current entry, replaced
    given = useRef(true);

  const step = (seen: Seen) => {
    const { next, attempt: at } = afterFailure(seen, attempt.current, retried.current, bypass);
    attempt.current = at;
    if ('reopen' in next) {
      retried.current = next.reopen; // reached by a link inside the site, or before the rule was in place
      if (!given.current) setHistory(s => push(s, next.reopen)); // a link's page: a new entry
      load(next.reopen);
    } else if ('load' in next) {
      setHistory(s => replace(s, next.load)); // the http fallback takes the place of the https address
      load(next.load);
    } else {
      // the address failed (the https one when its refusal is shown after the http try); a link's: a new entry
      const url = next.show.url;
      setHistory(s => (given.current ? replace(s, url) : push(s, url)));
      given.current = false;
      setFailure(next.show);
      if (next.show.kind === 'refused') onRefused();
    }
  };
  const load = (url: string) => {
    given.current = true;
    watcher.current?.expect(url);
    setFrame(f => ({ src: url, n: f.n + 1 }));
    setFailure(null);
    // a page http under an https one: blocked by the browser, said at once when the page above is known (Chrome)
    if ('ancestorOrigins' in location && protocolOf(url) === 'http' && secureAbove())
      step({ kind: 'mixed', url, detail: '' });
  };
  /** Opens `url` (a new entry), `fallback` tried when it fails (only seen with the tracking). */
  const begin = (url: string, fallback: string | null) => {
    setHistory(s => push(s, url));
    retried.current = null;
    attempt.current = { fallback: track === 'on' ? fallback : null, first: null };
    load(url);
  };

  const followed = useEffectEvent((url: string, move: Move) => {
    retried.current = null;
    attempt.current = NO_ATTEMPT; // loaded: no fallback any more
    setHistory(s => (given.current ? replace(s, url) : follow(s, url, move)));
    given.current = false;
    setFailure(null);
  });
  const failed = useEffectEvent((seen: Seen) => step(seen));
  const src = useEffectEvent(() => frame.src);
  useEffect(() => {
    if (track !== 'on') return;
    const w = watchFrame({
      url: (url, move) => followed(url, move),
      error: (kind, url, detail) => failed({ kind, url, detail }),
    });
    const now = src();
    if (now) w.expect(now);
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
  /** Précédent (-1), Suivant (1): the entry's address opened again (reloaded); nothing at an end. */
  const go = (by: -1 | 1) => {
    const s = moveBy(history, by),
      url = current(s);
    if (s === history || !url) return;
    setHistory(s);
    retried.current = null;
    attempt.current = NO_ATTEMPT;
    load(url);
  };
  return { frame, shown, failure, begin, reload, go };
}
