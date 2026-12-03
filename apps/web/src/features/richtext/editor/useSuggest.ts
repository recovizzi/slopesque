// The editor's suggestion list (suggest.ts), as the chat computes it: `@` the special mentions then the members (me
// left out), `:co` the emoji (the room's first). Under the caret, 320 px at most, kept in the panel. Its keys: ↑ ↓
// choose, Entrée or Tab take, Échap closes.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../app/store';
import { suggest, type Suggestion } from '../../../lib/emoji';
import type { Suggestions } from '../../chat/composer/Suggestions';
import { activityHint, mentionSuggestions, specialSuggestions } from '../../chat/model';
import { useCustomEmoji } from '../useDocContext';
import type { SuggestBridge, SuggestOpen } from './suggest';

const WIDTH = 320;

export function useSuggest() {
  const [open, setOpen] = useState<SuggestOpen | null>(null);
  const [index, setIndex] = useState(0);
  const room = useStore(s => s.room),
    me = useStore(s => s.account?.id ?? '');
  const custom = useCustomEmoji();
  let items: Suggestion[] = [];
  if (open?.char === '@' && room)
    items = [
      ...specialSuggestions(open.query, activityHint(room, me)),
      ...mentionSuggestions(open.query, room.members, me),
    ].slice(0, 6);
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
  const list: Suggestions = {
    shown: open && items.length ? { items, index: at, style } : null,
    isOpen: !!open && items.length > 0,
    current: items[at],
    show: () => undefined,
    hide: () => setOpen(null),
    move: d => setIndex((at + d + items.length) % Math.max(1, items.length)),
  };
  return { bridge, list, choose: (s: Suggestion) => open?.choose(s) };
}
