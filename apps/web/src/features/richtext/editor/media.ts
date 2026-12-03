// Media put in the document (openspec: add-richtext-app, « Médias »): images (a file chosen, pasted or dropped: shown
// at once from the device, uploaded as a chat picture — usage `chat` —, its node then holds the server's id and
// address; refused or failed, the node goes, or the picture it replaced comes back), a GIF (its provider's link), a
// sticker of the room (its id). 20 at most (a table's cells included); inserted at the caret (or where dropped), or in
// place of a media; in a table's cell, alone in an empty one.
import type { Editor } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import { RICH_DOC_LIMITS, type GifRef, type StickerView } from '@slopesque/shared';
import { upload } from '../../../app/net';
import { useStore } from '../../../app/store';
import { readPicture } from '../../../lib/image-file';
import type { MediaViewAttrs } from '../convert';
import { DEFAULT_SIZE, TOO_MANY_MEDIA } from '../model';
import { cellPos } from './table';

type Attrs = MediaViewAttrs & { upload: string | null };

const base = (kind: Attrs['kind']) => ({
  kind,
  ref: null,
  gif: null,
  size: DEFAULT_SIZE[kind],
  align: 'left' as const,
  caption: null,
  upload: null,
});

/** The document's media, those of its tables' cells too. */
export function mediaCount(doc: PmNode) {
  let n = 0;
  doc.descendants(b => {
    if (b.type.name === 'media') n++;
    return b.type.name !== 'paragraph';
  });
  return n;
}
export const CELL_TAKEN = 'Un média va seul dans une cellule : choisis une cellule vide.';

function find(editor: Editor, token: string): { pos: number; node: PmNode } | null {
  let found: { pos: number; node: PmNode } | null = null;
  editor.state.doc.forEach((node, pos) => {
    if (node.type.name === 'media' && node.attrs.upload === token) found = { pos, node };
  });
  return found;
}

/** Puts `attrs` in place of the media at `at` (its size, alignment and caption kept for the same kind), or inserts it
 *  at `at` / the caret. */
function put(editor: Editor, attrs: Partial<Attrs>, at: number | null, replace: boolean) {
  if (replace && at !== null) {
    const old = editor.state.doc.nodeAt(at);
    if (old?.type.name !== 'media') return false;
    const keep =
      old.attrs.kind === attrs.kind ? { size: old.attrs.size, align: old.attrs.align, caption: old.attrs.caption } : {};
    editor.view.dispatch(editor.state.tr.setNodeMarkup(at, undefined, { ...attrs, ...keep }));
    return true;
  }
  const node = { type: 'media', attrs };
  // in a table's cell: the media alone, in an empty cell
  const cell = at === null ? cellPos(editor.state) : null;
  if (cell !== null) {
    const c = editor.state.doc.nodeAt(cell)!;
    if (c.textContent || c.firstChild?.type.name === 'media' || c.childCount > 1) {
      useStore.getState().fail(CELL_TAKEN);
      return false;
    }
    editor
      .chain()
      .focus()
      .insertContentAt({ from: cell + 1, to: cell + c.nodeSize - 1 }, node)
      .run();
    return true;
  }
  const chain = editor.chain().focus();
  (at === null ? chain.insertContent(node) : chain.insertContentAt(at, node)).run();
  return true;
}

/** Room for `n` more media: as many as fit (a word when some are left out). */
function room(editor: Editor, n: number, replace: boolean) {
  const left = replace ? n : Math.max(0, RICH_DOC_LIMITS.media - mediaCount(editor.state.doc));
  if (left < n) useStore.getState().fail(TOO_MANY_MEDIA);
  return Math.min(left, n);
}

export async function addImages(editor: Editor, files: File[], at: number | null = null, replace = false) {
  const st = useStore.getState();
  const take = files.filter(f => f.type.startsWith('image/') || !f.type).slice(0, room(editor, files.length, replace));
  for (const file of take) {
    const p = await readPicture(file);
    if (p.error) {
      st.fail(p.error);
      continue;
    }
    if (editor.isDestroyed) return;
    const token = crypto.randomUUID();
    const before = replace && at !== null ? editor.state.doc.nodeAt(at)?.attrs : null;
    put(
      editor,
      { ...base('image'), src: p.preview ? p.url : null, w: p.w, h: p.h, animated: p.animated, upload: token },
      at,
      replace,
    );
    const r = await upload('chat', file);
    if (editor.isDestroyed) return;
    const now = find(editor, token);
    if (!now) continue;
    const tr = editor.state.tr;
    if (!r.ok) {
      st.fail(r.error);
      if (before) tr.setNodeMarkup(now.pos, undefined, before);
      else tr.delete(now.pos, now.pos + now.node.nodeSize);
    } else
      tr.setNodeMarkup(now.pos, undefined, {
        ...now.node.attrs,
        ref: r.value.id,
        src: r.value.url,
        w: r.value.w,
        h: r.value.h,
        upload: null,
      });
    editor.view.dispatch(tr);
    if (at !== null && !replace) at = null; // the next ones follow the caret
  }
}

export function addGif(editor: Editor, g: GifRef, at: number | null) {
  if (!room(editor, 1, at !== null)) return;
  put(editor, { ...base('gif'), gif: g, src: g.url, w: g.w, h: g.h, animated: true }, at, at !== null);
}

export function addSticker(editor: Editor, st: StickerView, at: number | null) {
  if (!room(editor, 1, at !== null)) return;
  put(
    editor,
    { ...base('sticker'), ref: st.id, src: st.src, w: st.w, h: st.h, animated: st.animated },
    at,
    at !== null,
  );
}

/** An emoji picked: a room's one (`:name:`) as its picture, a standard one as itself. */
export function addEmoji(editor: Editor, e: string) {
  const custom = /^:([a-z0-9_]+):$/.exec(e);
  editor
    .chain()
    .focus()
    .insertContent(custom ? { type: 'emoji', attrs: { name: custom[1] } } : e)
    .run();
}

/** « Mentionner »: an « @ » at the caret (after a space), its suggestions open. */
export function startMention(editor: Editor) {
  const { $from } = editor.state.selection;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc');
  editor
    .chain()
    .focus()
    .insertContent(before && !/\s$/.test(before) ? ' @' : '@')
    .run();
}
