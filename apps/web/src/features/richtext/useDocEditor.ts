// The editor of the app (openspec: add-richtext-app, design decisions 2 and 5): Tiptap on the app's draft — read once
// when it opens (the draft, or the document being edited), kept on the device a moment after each change (at once
// before an edit takes its place: open.ts onFlush) —, the title beside it, the draft as the server will take it
// (convert.ts) for the counter, the preview and the sending. A picture pasted or dropped is uploaded (media.ts); a table
// pasted is cut to the limits (table-paste.ts); the suggestions are React's (useSuggest).
import { Fragment, Slice } from '@tiptap/pm/model';
import { useEditor } from '@tiptap/react';
import { RICH_DOC_LIMITS } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { fromEditor, toEditor, type PmNode } from './convert';
import { editorExtensions } from './editor/extensions';
import { addImages } from './editor/media';
import type { SuggestBridge } from './editor/suggest';
import { tableCount } from './editor/table';
import { cropPasted } from './editor/table-paste';
import type { Draft } from './model';
import { draftMemory, onFlush } from './open';
import { useCustomEmoji } from './useDocContext';

const KEEP_DELAY = 400;

const imagesOf = (data: DataTransfer | null) => [...(data?.files ?? [])].filter(f => f.type.startsWith('image/'));

/** An image still uploading in the editor's document. */
const uploading = (json: PmNode) => (json.content ?? []).some(n => n.type === 'media' && !!n.attrs?.upload);

export function useDocEditor(bridge: { current: SuggestBridge | null }, onLink: () => void) {
  const custom = useCustomEmoji();
  const [start] = useState(() => draftMemory().get());
  const [title, setTitleState] = useState(start.doc.title);
  const [state, setState] = useState<{ draft: Draft; uploading: boolean }>({ draft: start, uploading: false });
  const timer = useRef(0),
    pending = useRef<Draft | null>(null);

  const keep = (draft: Draft) => {
    pending.current = draft;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (pending.current) draftMemory().set(pending.current);
      pending.current = null;
    }, KEEP_DELAY);
  };
  const flushNow = () => {
    clearTimeout(timer.current);
    if (pending.current) draftMemory().set(pending.current);
    pending.current = null;
  };

  const editor = useEditor(
    {
      extensions: editorExtensions(bridge, onLink), // onLink: a state setter, the same at every render
      content: toEditor(start, new Set(custom.map(c => c.name))),
      editorProps: {
        attributes: { class: 'rt-doc rt-editor', 'aria-label': 'Texte du document', 'aria-multiline': 'true' },
        transformPasted: (slice, view) => {
          const json = (slice.content.toJSON() ?? []) as PmNode[];
          if (!json.some(n => n.type === 'table')) return slice;
          const r = cropPasted(json, RICH_DOC_LIMITS.tables - tableCount(view.state.doc));
          if (r.note) useStore.getState().fail(r.note);
          return new Slice(Fragment.fromJSON(view.state.schema, r.nodes), slice.openStart, slice.openEnd);
        },
        handlePaste: (view, e) => {
          const files = imagesOf(e.clipboardData);
          if (!files.length || e.clipboardData?.getData('text/html')) return false;
          void addImages(editorRef.current!, files);
          return true;
        },
        handleDrop: (view, e, _slice, moved) => {
          const files = imagesOf(e.dataTransfer);
          if (moved || !files.length) return false;
          const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
          const $pos = at ? view.state.doc.resolve(at.pos) : null;
          void addImages(editorRef.current!, files, $pos ? $pos.before(1) : null);
          return true;
        },
      },
      onUpdate: ({ editor: e }) => update(e.getJSON() as PmNode),
    },
    [],
  );
  const editorRef = useRef(editor);
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const titleRef = useRef(title);
  const update = (json: PmNode, t = titleRef.current) => {
    const draft = fromEditor(json, t);
    draft.doc.title = t; // kept as typed while writing (trimmed when sent)
    setState({ draft, uploading: uploading(json) });
    keep(draft);
  };
  const setTitle = (t: string) => {
    titleRef.current = t;
    setTitleState(t);
    update(editor.getJSON() as PmNode, t);
  };

  const flushing = useEffectEvent(flushNow);
  useEffect(() => {
    onFlush(() => flushing());
    return () => {
      onFlush(null);
      flushing();
    };
  }, []);

  /** Everything cleared: an empty document, kept at once. */
  const clear = () => {
    titleRef.current = '';
    setTitleState('');
    editor.commands.clearContent(true);
    flushNow();
  };
  /** The draft as it will be sent (title trimmed). */
  const final = (): Draft => ({ ...state.draft, doc: { ...state.draft.doc, title: title.trim() } });
  return { editor, title, setTitle, draft: state.draft, uploading: state.uploading, clear, final, flush: flushNow };
}
