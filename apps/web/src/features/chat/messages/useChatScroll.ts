// The chat's scrolling (openspec: chat-activity, Défilement et chargement du chat): it opens at its bottom and follows
// the last message when it was there (or when I just wrote); shown again, resized, or a line grown (a picture, a
// preview, a reaction, a poll), it stays at its bottom.
// Higher up, a button brings it back down, with the number of messages arrived since; at its top, the older messages
// are asked for (the place kept).
import { useEffect, useLayoutEffect, useRef, useState, type RefObject, type UIEvent, type WheelEvent } from 'react';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { freshCount, nearBottom, nearTop } from '../model';

const SETTLE = 700; // ms after the button: what grew meanwhile (a picture loaded), at the very bottom in the end

export function useChatScroll(listRef: RefObject<HTMLUListElement | null>) {
  const chat = useStore(s => s.room!.chat),
    scope = useStore(s => s.room!.scope),
    me = useStore(s => s.account!.id);
  const atBottom = useRef(true),
    lastSeen = useRef(0),
    goingDown = useRef(0); // the button was clicked: on its way down
  const [away, setAway] = useState(false),
    [unread, setUnread] = useState(0),
    [loadingMore, setLoadingMore] = useState(false);
  const count = chat.messages.length,
    last = chat.messages.at(-1);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && (atBottom.current || last?.from === me)) el.scrollTop = el.scrollHeight;
    else if (last && lastSeen.current && last.id > lastSeen.current) {
      const fresh = freshCount(chat.messages, lastSeen.current, scope);
      setUnread(n => n + fresh);
    }
    if (last) lastSeen.current = last.id;
    // Runs on a new message only, not on each change of one (a reaction, an edit). Not an effect event: one called
    // from a layout effect missed the new messages (the « button counts the new messages » e2e, 2026-11-26).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deliberate: keyed on the last message's id
  }, [count, last?.id, me]);

  // At the bottom, it stays there when the list or a line changes size: the panel resized, a picture or a link's
  // preview loaded, a reaction added, a poll updated. Each line is watched (new ones as they come); higher up, nothing
  // moves.
  useEffect(() => {
    const el = listRef.current!;
    const ro = new ResizeObserver(() => {
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(el);
    for (const line of el.children) ro.observe(line);
    const lines = new MutationObserver(changes => {
      for (const c of changes) {
        for (const n of c.addedNodes) if (n instanceof Element) ro.observe(n);
        for (const n of c.removedNodes) if (n instanceof Element) ro.unobserve(n);
      }
    });
    lines.observe(el, { childList: true });
    return () => {
      ro.disconnect();
      lines.disconnect();
    };
  }, [listRef]);

  function toBottom(smooth = false) {
    const el = listRef.current;
    if (!el) return;
    atBottom.current = true;
    setAway(false);
    setUnread(0);
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    clearTimeout(goingDown.current);
    goingDown.current = window.setTimeout(() => {
      goingDown.current = 0;
      if (atBottom.current) el.scrollTop = el.scrollHeight;
    }, SETTLE);
  }

  /** The page before the first message shown, the place in the list kept. */
  async function more() {
    const first = chat.messages[0];
    if (!first || loadingMore || !chat.hasMore) return;
    setLoadingMore(true);
    const el = listRef.current!,
      h = el.scrollHeight;
    const r = await request('chat:history', { before: first.id });
    if (r.ok) {
      useStore.getState().prependPage(r.value);
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight - h;
      });
    }
    setLoadingMore(false);
  }

  function onScroll(e: UIEvent<HTMLElement>) {
    const el = e.currentTarget;
    if (nearTop(el)) void more();
    if (goingDown.current) return; // on its way down (the button): not « away »
    atBottom.current = nearBottom(el);
    setAway(!atBottom.current);
    if (atBottom.current) setUnread(0);
  }

  function onWheel(e: WheelEvent) {
    if (e.deltaY < 0 && goingDown.current) {
      clearTimeout(goingDown.current); // scrolled up on the way down: the reader takes over
      goingDown.current = 0;
    }
  }

  return { away, unread, loadingMore, hasMore: chat.hasMore, start: chat.start, toBottom, more, onScroll, onWheel };
}
