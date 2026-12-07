// The bottom of the chat: the picture waiting and the message answered (above the field), the field (its suggestions
// above it), « Envoyer », the « + » and the windows it opens (GIF, emoji). A picture can also be dropped on the chat,
// or pasted in the field (openspec update-image-formats: the same as a dropped one; a text pasted stays a text).
// The text being written is kept on the device (draft-store.ts): the chat moving between the drawer and the stage,
// or the panel opened again, finds it in its field. Editing my message (openspec: add-message-edit): the bar above the
// field shows it as it is now (its picture, which it can take off), the field holds its new text (the draft set aside,
// untouched, back after), the « + » adds emoji only and no picture waits meanwhile (a pasted one refused by a note);
// Entrée replaces the message; ↑ in the empty field edits my last message still editable. A text inserted from elsewhere
// (insert.ts: « Insérer » of the Stickers et emoji app) is written at the caret.
import { useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from 'react';
import type { MessageView } from '@slopesque/shared';
import { serverNow } from '../../../app/clock';
import { useStore } from '../../../app/store';
import { FileInput, IconButton, RichInput, type RichInputHandle } from '../../../design';
import { loadDraft, saveDraft } from './draft-store';
import { pastedFile } from '../../../lib/image-file';
import type { CustomEmoji } from '../../../lib/emoji';
import { customEmojiSpans } from '../../../lib/rich-text';
import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';
import { pickerOpen } from '../../pickers/emoji/picker';
import { onChatInsert } from '../insert';
import { GifPicker } from '../../pickers/gifs/GifPicker';
import { pushRecentGif, type Gif } from '../../pickers/gifs/model';
import { editableIds } from '../model';
import { AttachBar, EditBar, ReplyBar } from './Bars';
import { PlusMenu } from './PlusMenu';
import { SuggestionList, useSuggestions } from '../../pickers/Suggestions';
import { EDITING_PICTURE_NOTE, type Attachments } from './useAttachments';
import { useDraft } from './useDraft';
import { useSend, type ChatModal, type Editing } from './useSend';

interface ComposerProps {
  inputRef: RefObject<RichInputHandle | null>;
  files: Attachments;
  replyTo: MessageView | null;
  setReplyTo: (m: MessageView | null) => void;
  /** My message being edited, and its new text; an edit started (the pencil, ↑). */
  edit: Editing | null;
  setEdit: (e: Editing | null) => void;
  startEdit: (m: MessageView) => void;
  custom: CustomEmoji[];
  onModal: (m: ChatModal) => void;
  /** The chat is the stage: its field (with the bars above it) is the stage's bottom band, the Toasts stand above it
   *  (design's toast.css: data-toast-floor). */
  floor?: boolean;
}

export function Composer(props: ComposerProps) {
  const { inputRef, files, replyTo, setReplyTo, edit, setEdit, startEdit, custom, onModal, floor } = props;
  const roomMembers = useStore(s => s.room!.members),
    me = useStore(s => s.account)!.id,
    setNote = useStore(s => s.set);
  // the message being edited, as it is now (a message gone: no longer an edit)
  const editing = useStore(s => (edit && s.room!.chat.messages.find(m => m.id === edit.id)) || null);
  const [kept, setKept, storeDraft] = useKeptDraft(me);
  // the field: the edit's text while editing, else the draft (kept on the device)
  const draft = editing ? edit!.text : kept,
    setDraft = editing ? (text: string) => setEdit({ ...edit!, text }) : setKept;
  const [menu, setMenu] = useState(false),
    [picked, setPicked] = useState<{ id: string; name: string }[]>([]); // members taken after « @ », this message
  const [gif, setGif] = useState<Element | null>(null),
    [emoji, setEmoji] = useState<Element | null>(null); // the windows open, next to the « + »
  const plusRef = useRef<HTMLButtonElement>(null),
    fileRef = useRef<HTMLInputElement>(null);
  const suggestions = useSuggestions();
  const pictures = useMemo(() => (text: string) => customEmojiSpans(text, custom), [custom]);
  const { send, command } = useSend({
    draft,
    setDraft,
    storeDraft,
    replyTo,
    setReplyTo,
    files,
    custom,
    inputRef,
    onModal,
    hideSuggestions: suggestions.hide,
    picked,
    clearPicked: () => setPicked([]),
    edit: editing && edit,
    editPicture: !!editing?.media,
    endEdit: () => setEdit(null),
  });
  const typing = useDraft({
    draft,
    setDraft,
    inputRef,
    custom,
    suggestions,
    command,
    cancel: () => {
      if (editing) setEdit(null);
      else if (replyTo) setReplyTo(null);
      else return false;
      return true;
    },
    plain: !!editing,
    onMention: who => setPicked(list => [who, ...list.filter(x => x.name !== who.name)]),
    editLast: () => {
      if (editing || replyTo) return false;
      const st = useStore.getState(),
        list = st.room!.chat.messages,
        // a document is edited in its app, not here: ↑ skips it
        id = editableIds(
          list.filter(x => x.kind !== 'doc'),
          me,
          serverNow(),
        ).at(-1),
        m = id === undefined ? undefined : list.find(x => x.id === id);
      if (m) startEdit(m);
      return !!m;
    },
  });
  useEscapeChain(files, inputRef, menu || !!gif || !!emoji);
  // a text written from elsewhere (« Insérer » of the Stickers et emoji app): at the caret
  const insert = useEffectEvent((text: string) => typing.insert(text));
  useEffect(() => onChatInsert(t => insert(t)), []);

  const chooseGif = (g: Gif) => {
    const st = useStore.getState();
    st.setDevice({ gifRecent: pushRecentGif(st.device.gifRecent, g) });
    files.attachIt({ kind: 'gif', gif: g });
  };
  const members = new Map(roomMembers.map(m => [m.id, m]));

  return (
    <>
      <div className="chat-compose" data-toast-floor={floor ? '' : undefined}>
        {files.attach && !editing && (
          <AttachBar attach={files.attach} sending={files.sending} onDrop={files.dropAttach} />
        )}
        {replyTo && !editing && (
          <ReplyBar m={replyTo} members={members} me={me} custom={custom} onCancel={() => setReplyTo(null)} />
        )}
        {editing && (
          <EditBar
            m={editing}
            members={members}
            me={me}
            custom={custom}
            onCancel={() => setEdit(null)}
            removed={!!edit!.removeMedia}
            onRemove={removeMedia => setEdit({ ...edit!, removeMedia })}
          />
        )}
        <form className="chat-form" data-form="chat" onSubmit={e => void send(e)}>
          <RichInput
            ref={inputRef}
            name="text"
            aria-label="Message"
            className="chat-field"
            pictures={pictures}
            placeholder={
              editing
                ? 'Modifier ton message…'
                : files.attach
                  ? "Un texte avec l'image (facultatif)…"
                  : replyTo
                    ? 'Ta réponse…'
                    : 'Écrire un message… (/ pour les commandes)'
            }
            maxLength={500}
            value={draft}
            onChange={typing.onType}
            onKeyDown={typing.onKey}
            onPaste={e => {
              const file = pastedFile(e.clipboardData);
              if (!file) return; // a text: pasted as always
              e.preventDefault();
              if (editing) setNote({ note: EDITING_PICTURE_NOTE });
              else void files.choose(file);
            }}
            onBlur={suggestions.hide}
          />
          <IconButton icon="send" label="Envoyer" type="submit" />
          <PlusMenu
            open={menu}
            onOpen={setMenu}
            plusRef={plusRef}
            onFile={() => fileRef.current?.click()}
            onSticker={() => {
              files.cancelPick();
              files.setStickers(!files.stickers);
            }}
            onGif={() => setGif(plusRef.current)}
            onEmoji={() => setEmoji(plusRef.current)}
            editing={!!editing}
          />
        </form>
      </div>
      <FileInput ref={fileRef} accept="image/*,.heic,.heif" onFiles={([f]) => void files.choose(f!)} />
      <SuggestionList list={suggestions} onChoose={typing.complete} />
      {gif && <GifPicker anchor={gif} onPick={chooseGif} onClose={() => setGif(null)} />}
      {emoji && <EmojiPicker anchor={emoji} keepOpen onPick={typing.insert} onClose={() => setEmoji(null)} />}
    </>
  );
}

/** The field's text, kept on the device for this server, room and player: read when the field is created (the chat
 *  moved, the panel opened again), written at each change — also after the field is gone (a message sent while the
 *  chat moved), so a message sent is never found again. Composer is keyed by the room: another room, another draft.
 *  The third value writes the device only: a message being sent leaves the device at once (the panel may close
 *  before the server answers), the field keeping it until then. */
function useKeptDraft(me: string) {
  const server = useStore(s => s.device.server),
    room = useStore(s => s.room!.room.key);
  const [draft, setDraft] = useState(() => loadDraft(server, room, me));
  const store = (text: string) => saveDraft(server, room, me, text);
  const keep = (text: string) => {
    setDraft(text);
    store(text);
  };
  return [draft, keep, store] as const;
}

/** Escape closes, one at a time, the file being sent, the stickers, then the picture waiting (from the field) — on
 *  the document, before the drawers and the panel itself (on `window`), but after an open menu or window (`busy`:
 *  the « + » menu, the GIF window, the emoji picker), which close first. */
function useEscapeChain(files: Attachments, inputRef: RefObject<RichInputHandle | null>, busy: boolean) {
  const { picked, stickers, attach, cancelPick, setStickers, dropAttach } = files;
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || busy || pickerOpen()) return;
    if (picked) cancelPick();
    else if (stickers) setStickers(false);
    else if (attach && document.activeElement === inputRef.current?.element) dropAttach();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
}
