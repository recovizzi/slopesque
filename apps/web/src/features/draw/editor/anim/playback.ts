// The playback and the onion skin, while the strip is shown (anim/Strip.tsx): playing, each frame stays its own delay
// then the next one comes (the timeline loops); the selection stays put (anim/selection.ts). The onion skin is the
// engine's (`onion`), off while playing and when the strip goes.
import { framesOf, stepFrame } from '@slopesque/draw';
import { useEffect } from 'react';
import { useEditor, useEditorStore } from '../store/context';
import { levelDoc } from '../store/levels';

export function usePlayback() {
  const store = useEditorStore();
  const playing = useEditor(s => s.playing);
  const frame = useEditor(s => s.frame);
  const ms = useEditor(s => framesOf(levelDoc(s)).find(f => f.id === s.frame)?.ms ?? null);
  useEffect(() => {
    if (!playing || !frame || ms === null) return;
    const timer = setTimeout(() => {
      const s = store.getState();
      const next = stepFrame(levelDoc(s), frame, 1);
      if (next && s.playing) s.set({ frame: next });
    }, ms);
    return () => clearTimeout(timer);
  }, [store, playing, frame, ms]);
  // the strip gone (a still document, the editor closed): no playing left behind
  useEffect(() => () => store.getState().set({ playing: false }), [store]);
}

export function useOnion() {
  const engine = useEditor(s => s.engine);
  const on = useEditor(s => s.onion && !s.playing);
  useEffect(() => {
    if (!engine) return;
    engine.onion(on);
    return () => engine.onion(false);
  }, [engine, on]);
}
