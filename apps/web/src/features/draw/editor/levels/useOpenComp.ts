// A double click on a composition on the canvas opens it (spec « Composition : entrer et appliquer »), with the
// selection tool, when the profile has compositions (a locked one too: opening changes nothing).
import { useEffect } from 'react';
import { useEditor, useEditorStore } from '../store/context';
import { frameDoc } from '../store/levels';

export function useOpenComp() {
  const store = useEditorStore();
  const engine = useEditor(s => s.engine);
  useEffect(() => {
    if (!engine) return;
    return engine.on({
      doubleClick: ({ id }) => {
        const s = store.getState();
        if (s.tool !== 'select' || !s.profile.comp || !id) return;
        if (frameDoc(s).layers.find(l => l.id === id)?.kind === 'comp') s.enterLevel([...s.level, id]);
      },
    });
  }, [engine, store]);
}
