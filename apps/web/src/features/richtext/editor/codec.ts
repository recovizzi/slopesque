// How the editor reads and writes its host's draft, by the document's dialect (profile.ts): the chat's (a title above
// the text: convert.ts) or a book's page (no title: convert-book.ts). useDocEditor takes the one its profile names.
import { bookDocFonts, docFonts, type FontKey } from '@slopesque/shared';
import { fromEditor, toEditor, type PmNode } from '../convert';
import { bookFromEditor, bookToEditor } from '../convert-book';
import type { BookDraft, Draft } from '../model';
import type { DocDialect } from './profile';

/** Each dialect's draft. */
export interface DialectDraft {
  chat: Draft;
  book: BookDraft;
}

export interface DocCodec<D> {
  /** The editor's JSON as the draft, its title as typed (kept while writing). */
  from(json: PmNode, title: string): D;
  /** The draft as the editor takes it (`custom`: the room's emoji's names). */
  to(draft: D, custom: ReadonlySet<string>): PmNode;
  title(draft: D): string;
  /** The draft as it leaves: its title trimmed. */
  final(draft: D): D;
  /** The bundled fonts its text is written in (loaded while it is shown). */
  fonts(draft: D): FontKey[];
}

export const CODECS: { [K in DocDialect]: DocCodec<DialectDraft[K]> } = {
  chat: {
    from: (json, title) => {
      const draft = fromEditor(json, title);
      draft.doc.title = title;
      return draft;
    },
    to: toEditor,
    title: d => d.doc.title,
    final: d => ({ ...d, doc: { ...d.doc, title: d.doc.title.trim() } }),
    fonts: d => docFonts(d.doc),
  },
  book: {
    from: json => bookFromEditor(json),
    to: d => bookToEditor(d),
    title: () => '',
    final: d => d,
    fonts: d => bookDocFonts(d.doc).flatMap(f => (f.kind === 'builtin' ? [f.key] : [])),
  },
};
