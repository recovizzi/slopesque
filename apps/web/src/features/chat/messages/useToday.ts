// Today for the chat's separators (openspec: add-message-times): midnight of the server's day (this clock corrected by
// the skew), in the player's time zone. Checked every minute; the list is drawn again only when the day changes (at
// midnight, or after a sleep that crossed it), so « Aujourd'hui » becomes « Hier » without reloading the chat.
import { useEffect, useState } from 'react';
import { useClockSkew } from '../../../app/hooks';
import { startOfDay } from '../../../lib/moments';

const EVERY = 60_000;

export function useToday() {
  const skew = useClockSkew();
  const [today, setToday] = useState(() => startOfDay(Date.now() + skew));
  useEffect(() => {
    const check = () => setToday(startOfDay(Date.now() + skew)); // the same day: no new render
    check();
    const t = setInterval(check, EVERY);
    return () => clearInterval(t);
  }, [skew]);
  return today;
}
