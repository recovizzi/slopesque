// The editor's suggestion list (suggest.ts), as the chat computes it: `@` the special mentions (when the profile
// offers them) then the members (me left out), `:co` the emoji (the room's first; the room read by room.ts). Under the
// caret, 320 px at most, kept in the panel; what it shows is the SuggestionList's plain `shown`. Its keys: ↑ ↓ choose,
// Entrée or Tab take, Échap closes.
import { useEffect, useRef, useState } from 'react';
import { suggest, type Suggestion } from '../../../lib/emoji';
import type { SuggestShown } from '../../../design';
import { useMentions, useRoomEmoji } from './room';
import type { SuggestBridge, SuggestOpen } from './suggest';

const WIDTH = 320;

/** `specials`: « @everyone » and « @activity » offered (the editor's profile). */
export function useSuggest(specials: boolean) {
  const [open, setOpen] = useState<SuggestOpen | null>(null);
  const [index, setIndex] = useState(0);
  const mentions = useMentions(specials);
  const custom = useRoomEmoji();
  let items: Suggestion[] = [];
  if (open?.char === '@') items = mentions(open.query);
  else if (open?.char === ':') items = suggest(open.query, custom);
  const at = items.length ? Math.min(index, items.length - 1) : 0;

  const live = useRef({ items, at, open });
  useEffect(() => {
    live.current = { items, at, open };
  });
  const bridge = useRef<SuggestBridge>({
    show: next => {
      const old = live.current.open;
      if (!next || old?.char !== next.char || old.query !== next.query) setIndex(0);
      setOpen(next);
    },
    key: e => {
      const { items: list, at: i, open: o } = live.current;
      if (!o || !list.length) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        setIndex((i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length);
        return true;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        o.choose(list[i]!);
        return true;
      }
      if (e.key === 'Escape') {
        setOpen(null);
        return true;
      }
      return false;
    },
  });

  const r = open?.rect;
  const style = r
    ? { left: Math.max(4, Math.min(r.left, innerWidth - WIDTH - 4)), top: r.bottom + 4, width: WIDTH }
    : {};
  const shown: SuggestShown<Suggestion> | null = open && items.length ? { items, index: at, style } : null;
  return { bridge, shown, choose: (s: Suggestion) => open?.choose(s) };
}
