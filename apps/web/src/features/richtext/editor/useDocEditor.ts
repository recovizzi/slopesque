// The editor's state (openspec: add-richtext-app, design decisions 2 and 5; add-proposals-app, decision 1;
// add-book-app): Tiptap on the host's draft (its DraftStore) — read once when it opens, kept a moment after each
// change, at once on flush(), clear() and when the editor goes —, the title beside it, the draft as its dialect keeps
// it (codec.ts: the chat's as the server will take it, for the counter, the preview and the sending; a book's page),
// the bundled fonts it is written in loaded. A picture pasted or dropped is uploaded with the profile's usage
// (media.ts); a table pasted is cut to the limits (table-paste.ts); the suggestions are React's (useSuggest).
import { Fragment, Slice } from '@tiptap/pm/model';
import { useEditor } from '@tiptap/react';
import { RICH_DOC_LIMITS } from '@slopesque/shared';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { uploadingIn, type PmNode } from '../convert';
import { useFonts } from '../fonts';
import { CODECS, type DialectDraft } from './codec';
import { editorExtensions } from './extensions';
import { addImages } from './media';
import type { DocDialect, DocProfile } from './profile';
import { useEditorRoom } from './room';
import type { SuggestBridge } from './suggest';
import { tableCount } from './table-ops';
import { cropPasted } from './table-paste';
import type { DraftStore } from './types';

const KEEP_DELAY = 400;

const imagesOf = (data: DataTransfer | null) => [...(data?.files ?? [])].filter(f => f.type.startsWith('image/'));

export function useDocEditor<K extends DocDialect>(
  store: DraftStore<DialectDraft[K]>,
  profile: DocProfile<K>,
  bridge: { current: SuggestBridge | null },
  onLink: () => void,
  /** The editable's accessible name, given by the host. */
  label = 'Texte du document',
) {
  type D = DialectDraft[K];
  const room = useEditorRoom(),
    custom = room.emoji;
  const [codec] = useState(() => CODECS[profile.dialect]); // the dialect is the profile's, read once
  const [kept] = useState(store); // the one given at mount (a key per draft)
  const [start] = useState(() => kept.get());
  const [title, setTitleState] = useState(() => codec.title(start));
  const [state, setState] = useState<{ draft: D; uploading: boolean }>({ draft: start, uploading: false });
  useFonts(codec.fonts(state.draft));
  const timer = useRef(0),
    pending = useRef<D | null>(null);

  const keep = (draft: D) => {
    pending.current = draft;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (pending.current) kept.set(pending.current);
      pending.current = null;
    }, KEEP_DELAY);
  };
  const flushNow = () => {
    clearTimeout(timer.current);
    if (pending.current) kept.set(pending.current);
    pending.current = null;
  };

  const editor = useEditor(
    {
      // read once, at the editor's creation: later renders' onLink and profile are not looked at
      extensions: editorExtensions(bridge, onLink, profile, room),
      content: codec.to(start, new Set(custom.map(c => c.name))),
      editorProps: {
        attributes: {
          class: profile.dialect === 'book' ? 'rt-doc rt-editor rt-book' : 'rt-doc rt-editor',
          'aria-label': label,
          'aria-multiline': 'true',
        },
        transformPasted: (slice, view) => {
          const json = (slice.content.toJSON() ?? []) as PmNode[];
          if (!json.some(n => n.type === 'table')) return slice;
          const r = cropPasted(json, RICH_DOC_LIMITS.tables - tableCount(view.state.doc));
          if (r.note) room.fail(r.note);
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
          // where dropped: in a table's cell, else before its block (media.ts)
          const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
          void addImages(editorRef.current!, files, at ? at.pos : null);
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
    const draft = codec.from(json, t); // its title kept as typed while writing (trimmed when sent)
    setState({ draft, uploading: uploadingIn(json) });
    keep(draft);
  };
  const setTitle = (t: string) => {
    titleRef.current = t;
    setTitleState(t);
    update(editor.getJSON() as PmNode, t);
  };

  const flushing = useEffectEvent(flushNow);
  useEffect(() => () => flushing(), []);

  /** Everything cleared: an empty document, kept at once. */
  const clear = () => {
    titleRef.current = '';
    setTitleState('');
    editor.commands.clearContent(true);
    flushNow();
  };
  /** The draft as it will be sent (title trimmed). */
  const final = (): D => codec.final(state.draft);
  return { editor, title, setTitle, draft: state.draft, uploading: state.uploading, clear, final, flush: flushNow };
}
