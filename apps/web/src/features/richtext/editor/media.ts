// Media put in the document (openspec: add-richtext-app, « Médias »): images (a file chosen, pasted or dropped: shown
// at once from the device, uploaded with the usage of the editor's profile — `chat` for Texte riche: extensions.ts
// DocUpload —, its node then holds the server's id and address; refused or failed, the node goes, or the picture it
// replaced comes back), a GIF (its provider's link), a sticker of the room (its id). 20 at most (a table's cells
// included); inserted at the caret (or where dropped), or in place of a media (« Remplacer »: its alignment kept; its
// size and caption between an image and a GIF); in a table's cell, alone in an empty one. An upload's end finds its
// node wherever it is (a cell's too).
import type { Editor } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import { NodeSelection, type Transaction } from '@tiptap/pm/state';
import { RICH_DOC_LIMITS, type GifRef, type StickerView } from '@slopesque/shared';
import { upload } from '../../../app/upload';
import { useStore } from '../../../app/store';
import { readPicture } from '../../../lib/image-file';
import type { MediaViewAttrs } from '../convert';
import { DEFAULT_SIZE, TOO_MANY_MEDIA } from '../model';
import { cellOf } from './align';

/** The editor's own attributes: an upload in progress (its token), the slot a drawing goes back to (« Modifier dans
 *  Dessin »: draw.ts). Neither is kept in the draft. */
type Attrs = MediaViewAttrs & { upload: string | null; slot: string | null };

const base = (kind: Attrs['kind']) => ({
  kind,
  ref: null,
  gif: null,
  size: DEFAULT_SIZE[kind],
  align: 'left' as const,
  caption: null,
  upload: null,
  slot: null,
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

/** The media whose `attr` is `token`, wherever it is (at the root, in a table's cell). */
function findMedia(doc: PmNode, attr: 'upload' | 'slot', token: string): { pos: number; node: PmNode } | null {
  let found: { pos: number; node: PmNode } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === 'media' && node.attrs[attr] === token) found = { pos, node };
    return !node.isTextblock;
  });
  return found;
}
/** The media uploading under `token`. */
export const findUpload = (doc: PmNode, token: string) => findMedia(doc, 'upload', token);
/** The media whose slot is `token` (where a drawing goes back to). */
export const findSlot = (doc: PmNode, token: string) => findMedia(doc, 'slot', token);

/** `attrs` on the media at `pos` (its node replaced), still selected if it was. */
function markup(tr: Transaction, pos: number, attrs: Record<string, unknown>) {
  const was = tr.selection instanceof NodeSelection && tr.selection.from === pos;
  tr.setNodeMarkup(pos, undefined, attrs);
  if (was) tr.setSelection(NodeSelection.create(tr.doc, pos));
  return tr;
}

/** What a media replaced by one of `kind` hands on: its alignment; its size and caption when both are pictures (an
 *  image, a GIF) or both stickers; its slot (a drawing still on its way back goes to the media in its place). */
export function kept(
  old: Pick<Attrs, 'kind' | 'size' | 'align' | 'caption'> & { slot?: string | null },
  kind: Attrs['kind'],
) {
  const same = (old.kind === 'sticker') === (kind === 'sticker');
  const slot = old.slot ? { slot: old.slot } : {};
  return same ? { align: old.align, size: old.size, caption: old.caption, ...slot } : { align: old.align, ...slot };
}

/** Puts `attrs` in place of the media at `at` (kept: what it hands on), or inserts it at `at` / the caret: in a table's
 *  cell, in it (alone, the cell empty), else as a block of the document's root. */
function put(editor: Editor, attrs: Partial<Attrs> & Pick<Attrs, 'kind'>, at: number | null, replace: boolean) {
  if (replace && at !== null) {
    const old = editor.state.doc.nodeAt(at);
    if (old?.type.name !== 'media') return false;
    const keep = kept(old.attrs as Attrs, attrs.kind);
    editor.view.dispatch(markup(editor.state.tr, at, { ...attrs, ...keep }));
    return true;
  }
  const node = { type: 'media', attrs };
  const $at = at === null ? editor.state.selection.$from : editor.state.doc.resolve(at);
  // in a table's cell: the media alone, in an empty cell
  const cell = cellOf($at);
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
  (at === null ? chain.insertContent(node) : chain.insertContentAt($at.depth ? $at.before(1) : at, node)).run();
  return true;
}

/** Room for `n` more media: as many as fit (a word when some are left out). */
function room(editor: Editor, n: number, replace: boolean) {
  const left = replace ? n : Math.max(0, RICH_DOC_LIMITS.media - mediaCount(editor.state.doc));
  if (left < n) useStore.getState().fail(TOO_MANY_MEDIA);
  return Math.min(left, n);
}

/** One image put at `at` (in place of the media there when `replace`), shown at once from the device, then uploaded:
 *  the server's picture once done; refused, it goes (or the media it replaced comes back). Its refusal, or null. */
export async function addImage(editor: Editor, file: File, at: number | null, replace: boolean) {
  const p = await readPicture(file);
  if (p.error) return p.error;
  if (editor.isDestroyed) return null;
  const token = crypto.randomUUID();
  const before = replace && at !== null ? editor.state.doc.nodeAt(at)?.attrs : null;
  const placed = put(
    editor,
    { ...base('image'), src: p.preview ? p.url : null, w: p.w, h: p.h, animated: p.animated, upload: token },
    at,
    replace,
  );
  if (!placed) return null;
  const r = await upload(editor.storage.rtUpload.usage, file);
  if (editor.isDestroyed) return null;
  const now = findUpload(editor.state.doc, token);
  if (!now) return null;
  const tr = editor.state.tr;
  if (!r.ok) {
    if (before) markup(tr, now.pos, before);
    else tr.delete(now.pos, now.pos + now.node.nodeSize);
  } else
    markup(tr, now.pos, {
      ...now.node.attrs,
      ref: r.value.id,
      src: r.value.url,
      w: r.value.w,
      h: r.value.h,
      upload: null,
    });
  editor.view.dispatch(tr);
  return r.ok ? null : r.error;
}

export async function addImages(editor: Editor, files: File[], at: number | null = null, replace = false) {
  const st = useStore.getState();
  const take = files.filter(f => f.type.startsWith('image/') || !f.type).slice(0, room(editor, files.length, replace));
  for (const file of take) {
    const error = await addImage(editor, file, at, replace);
    if (error) st.fail(error);
    if (editor.isDestroyed) return;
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
