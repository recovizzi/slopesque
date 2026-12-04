// A render of the work, made once when the window opens (and again when `key` changes): its blob once done — the
// card's measured size and what its button sends —, an animation's estimated weight (its file is made when it is
// sent), or `failed`. Each render has its own off-screen canvas, so the cards render side by side.
import { useEffect, useEffectEvent, useState, type RefObject } from 'react';
import type { DrawEditorHandle } from '../../editor';

export type Render =
  { state: 'pending' } | { state: 'done'; blob: Blob } | { state: 'estimated'; bytes: number } | { state: 'failed' };
const PENDING: Render = { state: 'pending' };

export function useRender(
  handle: RefObject<DrawEditorHandle | null>,
  key: string,
  /** The file, or an estimate of its weight (bytes). */
  make: (h: DrawEditorHandle) => Promise<Blob | number>,
): Render {
  const [got, setGot] = useState<{ key: string; render: Render }>({ key, render: PENDING });
  const run = useEffectEvent(make);
  useEffect(() => {
    let live = true;
    const h = handle.current;
    const said = (render: Render) => live && setGot({ key, render });
    if (!h) said({ state: 'failed' });
    else
      run(h).then(
        got => said(typeof got === 'number' ? { state: 'estimated', bytes: got } : { state: 'done', blob: got }),
        () => said({ state: 'failed' }),
      );
    return () => {
      live = false;
    };
  }, [handle, key]);
  return got.key === key ? got.render : PENDING;
}
