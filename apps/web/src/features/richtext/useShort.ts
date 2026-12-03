// Whether an element is smaller than `limit` px along `axis` (a short panel: the editor's tools fold into « ⋯ »; a
// narrow table: its bar's « Ligne ▾ », « Colonne ▾ »), followed as it resizes.
import { useCallback, useState } from 'react';

export function useShort(
  limit: number,
  axis: 'height' | 'width' = 'height',
): [boolean, (el: HTMLElement | null) => void] {
  const [short, setShort] = useState(false);
  const ref = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      const ro = new ResizeObserver(([e]) => setShort((e?.contentRect[axis] ?? limit) < limit));
      ro.observe(el);
      return () => ro.disconnect();
    },
    [limit, axis],
  );
  return [short, ref];
}
