// Whether an element is shorter than `limit` px (a short panel: the editor's tools fold into « ⋯ »), followed as it
// resizes.
import { useCallback, useState } from 'react';

export function useShort(limit: number): [boolean, (el: HTMLElement | null) => void] {
  const [short, setShort] = useState(false);
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      const ro = new ResizeObserver(([e]) => setShort((e?.contentRect.height ?? limit) < limit));
      ro.observe(el);
      return () => ro.disconnect();
    },
    [limit],
  );
  return [short, ref];
}
