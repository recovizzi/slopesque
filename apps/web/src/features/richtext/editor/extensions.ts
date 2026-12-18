// The editor's schema and behaviours (openspec: add-richtext-app, design decisions 2 to 4; add-book-app, « Éditeur
// réutilisable par profil »): Tiptap's starter kit (paragraphs, Titre 1 and 2, bold, italic, underline, strike, code,
// code block, quote, lists, separator, line break, links — http and https only, an address typed or pasted becomes one,
// a URL pasted on a selection links it —, undo), the checklists (`[] ` starts one), the tables (table.ts), the
// placeholder, the document of blocks and media, the room's emoji and the mentions, their suggestions, Ctrl+K (the link
// window), the alignments (align.ts), the text past 10 000 characters marked (`.rt-over`), and the media usage of the
// pictures uploaded (the host's profile: DocUpload, read by media.ts). What the profile's parts leave out is not in the
// schema at all (a book: no link, code, table, checklist, mention nor room emoji); the fonts and a book's styles come
// from styles.ts.
import { Extension } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import type { Node as PmNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { StarterKit } from '@tiptap/starter-kit';
import { charCount, linkAllowed, RICH_DOC_LIMITS } from '@slopesque/shared';
import type { UploadUsage } from '../../../app/upload';
import { TextAlign } from './align';
import { docNode, EmojiNode, MediaNode, MentionNode } from './nodes';
import { DIALECTS, partsOf, type DocProfile } from './profile';
import type { EditorRoom } from './room';
import { bookStyles, FontMark } from './styles';
import { SuggestExtension, type SuggestBridge, type SuggestChar } from './suggest';
import { tableExtensions } from './table';
import { TableDoom } from './table-ops';

/** The text past the limit, from the first character too many: counted as the server counts (docText). */
export function overDecorations(doc: PmNode, max: number = RICH_DOC_LIMITS.chars) {
  let n = 0;
  const out: Decoration[] = [];
  const over = (from: number, to: number) => out.push(Decoration.inline(from, to, { class: 'rt-over' }));
  doc.descendants((node, pos) => {
    if (node.isText) {
      const text = node.text ?? '',
        len = charCount(text);
      if (n + len > max) over(pos + [...text].slice(0, Math.max(0, max - n)).join('').length, pos + node.nodeSize);
      n += len;
    } else if (node.type.name === 'mention' || node.type.name === 'emoji') {
      const len =
        node.type.name === 'mention' ? charCount(String(node.attrs.label)) + 1 : charCount(String(node.attrs.name)) + 2;
      if (n + len > max) over(pos, pos + node.nodeSize);
      n += len;
    } else if (node.type.name === 'media' && typeof node.attrs.caption === 'string')
      n += charCount(node.attrs.caption.trim());
    return true;
  });
  return DecorationSet.create(doc, out);
}

const OverLimit = Extension.create({
  name: 'rtOverLimit',
  addProseMirrorPlugins: () => [
    new Plugin({
      key: new PluginKey('rt-over'),
      state: {
        init: (_, state) => overDecorations(state.doc),
        apply: (tr, old) => (tr.docChanged ? overDecorations(tr.doc) : old),
      },
      props: {
        decorations(state) {
          return this.getState(state);
        },
      },
    }),
  ],
});

declare module '@tiptap/core' {
  interface Storage {
    rtUpload: { usage: UploadUsage | null } & Pick<EditorRoom, 'upload' | 'fail'>;
  }
}
/** What the media functions need of the editor's host (editor/room.ts): the usage of the pictures uploaded into this
 *  editor (its profile's), where they are sent and where a refusal is said — `editor.storage.rtUpload`. */
export const DocUpload = (usage: UploadUsage | null, room: Pick<EditorRoom, 'upload' | 'fail'>) =>
  Extension.create({ name: 'rtUpload', addStorage: () => ({ usage, upload: room.upload, fail: room.fail }) });

/** Ctrl+K (⌘K): the link window. */
const LinkKey = (onLink: () => void) =>
  Extension.create({
    name: 'rtLinkKey',
    addKeyboardShortcuts: () => ({
      'Mod-k': () => {
        onLink();
        return true;
      },
    }),
  });

const cls = (name: string) => ({ HTMLAttributes: { class: name } });

/** What the empty document says: where to write, and the suggestions it offers. */
function placeholder(chars: SuggestChar[]) {
  const hints = [chars.includes('@') && '@ pour mentionner', chars.includes(':') && ': pour un emoji'].filter(Boolean);
  return hints.length ? `Écris ici… ${hints.join(', ')}` : 'Écris ici…';
}

export function editorExtensions(
  bridge: { current: SuggestBridge | null },
  onLink: () => void,
  profile: Pick<DocProfile, 'dialect' | 'parts' | 'upload'>,
  room: Pick<EditorRoom, 'upload' | 'fail'>,
) {
  const parts = partsOf(profile),
    dialect = DIALECTS[profile.dialect];
  const chars: SuggestChar[] = [...(parts.mentions ? ['@' as const] : []), ...(parts.emoji ? [':' as const] : [])];
  return [
    StarterKit.configure({
      document: false,
      heading: { levels: [1, 2], ...cls('rt-h') },
      paragraph: cls('rt-p'),
      blockquote: cls('rt-quote'),
      bulletList: cls('rt-ul'),
      orderedList: cls('rt-ol'),
      codeBlock: parts.code && { ...cls('rt-pre'), enableTabIndentation: false },
      code: parts.code && cls('rt-code'),
      horizontalRule: cls('rt-hr'),
      link: parts.links && {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: 'https',
        isAllowedUri: url => linkAllowed(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`),
        HTMLAttributes: { class: 'rt-link', target: null, rel: 'noopener noreferrer nofollow' },
      },
    }),
    ...(parts.tables ? [...tableExtensions, TableDoom] : []),
    ...(parts.tasks
      ? [TaskList.configure(cls('rt-tasks')), TaskItem.configure({ nested: true, ...cls('rt-task') })]
      : []),
    Placeholder.configure({ placeholder: placeholder(chars) }),
    docNode(parts.tables),
    MediaNode,
    ...(parts.emoji ? [EmojiNode] : []),
    ...(parts.mentions ? [MentionNode] : []),
    ...(chars.length ? [SuggestExtension(bridge, chars)] : []),
    ...(dialect.limited ? [OverLimit] : []),
    ...(parts.links ? [LinkKey(onLink)] : []),
    TextAlign.configure({ justify: parts.styles }),
    ...(dialect.marks === 'book' ? bookStyles() : parts.fonts ? [FontMark] : []),
    DocUpload(profile.upload, room),
  ];
}
