// The window's preview: the work as a PNG of 480 px at most, shown by an address that is dropped with the window.
import { useEffect, useState, type RefObject } from 'react';
import type { DrawEditorHandle } from '../../editor';

export function usePreview(handle: RefObject<DrawEditorHandle | null>): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true,
      made: string | null = null;
    handle.current?.still({ maxSide: 480, type: 'image/png', quality: 1, frame: null }).then(
      blob => {
        if (!live) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      () => undefined,
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [handle]);
  return url;
}
