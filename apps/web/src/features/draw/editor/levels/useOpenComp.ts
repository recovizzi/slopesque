// A double click on a composition on the canvas opens it (spec « Composition : entrer et appliquer »), with the
// selection tool, when the profile has compositions (a locked one too: opening changes nothing); on a rich text, its
// writing (rich/session.ts), when the profile and the host write rich texts.
import { useEffect } from 'react';
import { useEditor, useEditorStore } from '../store/context';
import { frameDoc } from '../store/levels';
import { openRich } from '../rich/session';

export function useOpenComp() {
  const store = useEditorStore();
  const engine = useEditor(s => s.engine);
  useEffect(() => {
    if (!engine) return;
    return engine.on({
      doubleClick: ({ id }) => {
        const s = store.getState();
        if (s.tool !== 'select' || !id) return;
        const kind = frameDoc(s).layers.find(l => l.id === id)?.kind;
        if (kind === 'comp' && s.profile.comp) s.enterLevel([...s.level, id]);
        else if (kind === 'rich') openRich(store, id);
      },
    });
  }, [engine, store]);
}
