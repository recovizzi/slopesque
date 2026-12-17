// The writing box (openspec: add-book-app, « Boîte d'écriture », T-158b, T-158c, F-071, F-076, F-077): the document
// editor without its page — no title, no footer, no action —, the text written in a box of the host's size (a book's
// `rich` layer, mounted by its host over the page, under the page's zoom), its bar of tools rendered in a container
// the host gives (out of the zoom: the same bar as the Texte riche app's, in its order, what the profile's parts
// offer, the text's place in its box among the alignments), the room given by the host (a book's: pictures kept on
// the device). The automatic fitting measures the text after each change, each new box and each font loaded
// (fit.ts) and says its scale (`onFit`). The handle drives its history (the host's own Annuler / Rétablir: F-071e),
// keeps its draft now and gives it, and makes the fitted size the text's own (« Appliquer la taille »: fit-size.ts);
// a box just drawn starts its text in the style it is given (`start`). Every window it opens goes through the
// Floating's portal (design.md § 15); a picture's bar keeps its size under the zoom (`zoom`). In a host's glass
// interface (a book's page, in the Dessin's editor), its bar wears the glass (`tone`): the host's tone, light or dark,
// so both show one theme.
import { EditorContent } from '@tiptap/react';
import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { cls } from '../../../design';
import { SuggestionList } from '../../pickers/Suggestions';
import { fitScale } from '../fit';
import { useFonts } from '../fonts';
import { FOLD_BELOW, useShort } from '../useShort';
import { boxStyle, type BookLook, type BoxAlign, type BoxGeometry } from '../view/book-look';
import type { DialectDraft } from './codec';
import { Insert } from './Insert';
import { LinkDialog } from './LinkDialog';
import { WritingProvider } from './parts';
import { PicksProvider } from './picks';
import { partsOf, type DocDialect, type DocProfile } from './profile';
import { keepFittedSizes, startIn, type StartStyle } from './fit-size';
import { EditorRoomProvider, type EditorRoom } from './room';
import { Tools } from './Tools';
import type { DraftStore } from './types';
import { useDocEditor } from './useDocEditor';
import { useSuggest } from './useSuggest';

export interface DocBoxHandle<D> {
  undo(): void;
  redo(): void;
  /** What its history can do now (the host greys its buttons). */
  can(): { undo: boolean; redo: boolean };
  /** The draft as written now. */
  final(): D;
  /** Kept now (its keeping waits a moment after each change). */
  flush(): void;
  focus(): void;
  /** « Appliquer la taille »: every run takes the size the fitting draws it at (one step; fit-size.ts); false when
   *  the text holds as it is. */
  keepFitted(): boolean;
}

export interface DocBoxProps<K extends DocDialect = 'book'> {
  profile: DocProfile<K>;
  /** Where its draft lives (read at mount: give the box a `key` per text). */
  draft: DraftStore<DialectDraft[K]>;
  room: EditorRoom;
  /** Where its bar goes; null while the host has none yet (no bar). */
  tools: HTMLElement | null;
  /** Its bar's tone: `glass` in a host's glass interface (its tone, `data-glass`, read from there); default `plain`. */
  tone?: 'plain' | 'glass';
  look: BookLook;
  box: BoxGeometry;
  /** The text's place in its box, chosen in the bar's alignments (absent: not offered). */
  onValign?: (valign: BoxAlign) => void;
  /** The automatic fitting on: the text's scale follows, said by `onFit` each time it changes. */
  fit: boolean;
  onFit?: (scale: number) => void;
  /** A box just drawn: the style its text starts in while it is empty (fit-size.ts `startIn`). */
  start?: StartStyle | null;
  /** The book's own fonts and its palette, offered in the bar. */
  bookFonts?: readonly string[];
  palette?: readonly string[];
  /** The page's zoom on the box (its CSS scale). */
  zoom?: number;
  /** Each change, at once (the draft is kept a moment later): the host reads `can()` again. */
  onChange?: (draft: DialectDraft[K]) => void;
  handle?: Ref<DocBoxHandle<DialectDraft[K]>>;
  className?: string;
}

export function DocBox<K extends DocDialect = 'book'>(props: DocBoxProps<K>) {
  const { profile } = props;
  const [writing] = useState(() => ({ dialect: profile.dialect, parts: partsOf(profile) }));
  return (
    <EditorRoomProvider value={props.room}>
      <WritingProvider value={writing}>
        <PicksProvider>
          <DocBoxBody {...props} />
        </PicksProvider>
      </WritingProvider>
    </EditorRoomProvider>
  );
}

function DocBoxBody<K extends DocDialect>(p: DocBoxProps<K>) {
  const suggest = useSuggest(p.profile.mentions.specials);
  const [linking, setLinking] = useState(false);
  const d = useDocEditor(p.draft, p.profile, suggest.bridge, () => setLinking(true));
  const [short, side] = useShort(FOLD_BELOW);
  const { editor } = d;
  useFonts(p.look.font.kind === 'builtin' ? [p.look.font.key] : []);

  const scale = useRef<number | null>(null); // the fitting's, as last measured
  useImperativeHandle(p.handle, () => ({
    undo: () => void editor.commands.undo(),
    redo: () => void editor.commands.redo(),
    can: () => ({ undo: editor.can().undo(), redo: editor.can().redo() }),
    final: d.final,
    flush: d.flush,
    focus: () => void editor.commands.focus(),
    keepFitted: () => keepFittedSizes(editor, scale.current ?? 1, p.look.size),
  }));

  const start = useRef(p.start); // read at mount, as the draft
  useEffect(() => (start.current ? startIn(editor, start.current) : undefined), [editor]);

  // the fitting, after each render (a change, a new box or look) and each font loaded
  const measure = useEffectEvent(() => {
    if (editor.isDestroyed) return;
    const el = editor.view.dom;
    const s = p.fit ? fitScale(el, p.box.h) : 1;
    el.style.setProperty('--book-scale', String(s));
    if (s === scale.current) return;
    scale.current = s;
    p.onFit?.(s);
  });
  useEffect(() => measure());
  useEffect(() => {
    const fonts = document.fonts;
    const again = () => measure();
    fonts?.addEventListener('loadingdone', again);
    return () => fonts?.removeEventListener('loadingdone', again);
  }, []);
  const changed = useEffectEvent((draft: DialectDraft[K]) => p.onChange?.(draft));
  const first = useRef(d.draft);
  useEffect(() => {
    if (d.draft !== first.current) changed(d.draft);
  }, [d.draft]);

  const place = p.onValign ? { value: p.box.valign, onChange: p.onValign } : undefined;
  return (
    <>
      <div
        className={cls('rt-box', `is-${p.box.valign}`, p.className)}
        style={boxStyle(p.box, p.look, { 'rt-box-zoom': p.zoom ?? 1 })}
        onMouseDown={e => {
          // the empty part of the box: the caret at the end of the text
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          editor.commands.focus('end');
        }}
      >
        <EditorContent editor={editor} />
      </div>
      {p.tools &&
        createPortal(
          <div className="rt-box-tools" ref={side}>
            <Tools
              editor={editor}
              short={short}
              tone={p.tone}
              onLink={() => setLinking(true)}
              extras={{ base: p.look, bookFonts: p.bookFonts, palette: p.palette, place }}
            />
          </div>,
          p.tools,
        )}
      <SuggestionList shown={suggest.shown} onChoose={suggest.choose} />
      <Insert editor={editor} />
      {linking && <LinkDialog editor={editor} onClose={() => setLinking(false)} />}
    </>
  );
}
