// What the chat's field sends (openspec: chat-activity): a message (its `:codes:` as emoji, the message it answers,
// the picture waiting with it, who it mentions — openspec: add-mentions), or a command (features/chat/commands: what it
// does, run here) that is not a message to everyone: what fails is said to me only (the store's note). While editing
// my message (openspec: add-message-edit), its new text replaces it instead (no command, no picture added), its
// picture taken off with it when asked.
import type { FormEvent, RefObject } from 'react';
import { findMentions, type IntentName, type MessageView } from '@slopesque/shared';
import { request } from '../../../app/net';
import { upload } from '../../../app/upload';
import { serverNow } from '../../../app/clock';
import { useStore } from '../../../app/store';
import type { RichInputHandle } from '../../../design';
import { expandCodes, loadCodes, type CustomEmoji } from '../../../lib/emoji';
import { lightImage } from './light-image';
import type { AppId } from '../../apps/catalog';
import { openApp, openLauncher } from '../../apps/open';
import { contextOf, runCommand, type CommandWindow, type Sending } from '../commands';
import type { Attachments } from './useAttachments';

/** A window opened by a command (/activity, /credit-social), or none. */
export type ChatModal = CommandWindow | null;
/** My message being edited: its id, its text in the field (the draft set aside meanwhile), and whether its picture is
 *  taken off when it is sent. */
export interface Editing {
  id: number;
  text: string;
  removeMedia?: boolean;
}

interface SendDeps {
  draft: string;
  setDraft: (text: string) => void;
  /** The draft kept on the device only (the field unchanged): emptied as a message leaves, written back if it fails. */
  storeDraft: (text: string) => void;
  replyTo: MessageView | null;
  setReplyTo: (m: MessageView | null) => void;
  files: Attachments;
  custom: CustomEmoji[];
  inputRef: RefObject<RichInputHandle | null>;
  hideSuggestions: () => void;
  onModal: (m: ChatModal) => void;
  /** The members taken from the suggestions after « @ » (the latest first): they win over a namesake. */
  picked: readonly { id: string; name: string }[];
  clearPicked: () => void;
  /** My message being edited (the field's text is its new text), whether it has a picture (then its text may be
   *  empty), and the end of the edit (the draft back). */
  edit: Editing | null;
  editPicture: boolean;
  endEdit: () => void;
}

/** The commands' context now (features/chat/commands, contextOf): the room as the store has it, at the server's time
 *  (my clock corrected by the measured skew); null outside a room. */
export function commandContext() {
  const st = useStore.getState();
  return st.room ? contextOf(st.room, st.account?.id ?? '', serverNow()) : null;
}

/** A message's text and its mentions as they leave (always a list, empty when none): `:codes:` as emoji, each « @name »
 *  of a member (the ones taken from the suggestions after « @ » first; the server checks each one). The chat's field,
 *  and the image viewer's reply (openspec: add-image-viewer). */
export function outgoing(text: string, custom: CustomEmoji[], picked: readonly { id: string; name: string }[]) {
  const sent = expandCodes(text, custom),
    st = useStore.getState(),
    me = st.account?.id ?? '';
  const mentions = findMentions(sent, [...picked, ...(st.room?.members ?? []).filter(m => m.id !== me)]);
  return { text: sent, mentions };
}

/** /apps: the launcher open (as the « Applis » bubble does), or an app shown. */
function openApps(app: AppId | null) {
  if (app) openApp(app);
  else openLauncher();
}

export function useSend(d: SendDeps) {
  const note = (text: string) => useStore.getState().setNote(text);
  /** The field focused again once sent (from the field or « Envoyer »), unless the player went on elsewhere while
   *  the server answered — into the first field of the activity a command opened: a late answer must not take it. */
  const refocus = () => {
    const input = d.inputRef.current,
      el = input?.element,
      at = el?.ownerDocument.activeElement;
    if (input && el && (!at || at === el.ownerDocument.body || el.closest('form')?.contains(at))) input.focus();
  };

  /** A command (from the field, or a suggestion that runs it): what its outcome says — a note, a window, an intent
   *  sent (a refusal said, or what its answer says), or the screamer's picture. */
  async function command(text: string) {
    const o = runCommand(text, commandContext()!);
    d.setDraft('');
    note('');
    if (o.do === 'note') note(o.text);
    else if (o.do === 'open') d.onModal(o.window);
    else if (o.do === 'apps') openApps(o.app);
    else if (o.do === 'scream') await scream(o.emoji);
    else await sent(o);
  }
  async function sent<N extends IntentName>(o: Sending<N>) {
    const r = await request(o.intent, o.body);
    if (!r.ok) note(r.error);
    else if (o.said) note(o.said(r.value));
  }

  /** /effet screamer: the picture waiting above the field (an image goes once, made light, never stored), or an emoji. */
  async function scream(emoji: string | null) {
    const a = d.files.attach;
    let picture: { kind: 'image' | 'sticker' | 'gif' | 'emoji'; value: string } | null = null;
    if (a?.kind === 'image') {
      d.files.setSending(true);
      const data = await lightImage(a.file);
      d.files.setSending(false);
      if (!data) return note('Cette image ne peut pas partir en screamer.');
      picture = { kind: 'image', value: data };
    } else if (a?.kind === 'sticker') picture = { kind: 'sticker', value: a.id };
    else if (a?.kind === 'gif') picture = { kind: 'gif', value: a.gif.url };
    else if (emoji) picture = { kind: 'emoji', value: emoji };
    if (!picture)
      return note(
        "Ajoute d'abord une image (+ → Fichier, Sticker ou GIF) : elle partira en screamer. Ou /effet screamer 😱.",
      );
    const r = await request('effect:send', { kind: 'screamer', target: null, picture });
    if (!r.ok) return note(r.error);
    d.files.dropAttach();
  }

  const written = (text: string) => outgoing(text, d.custom, d.picked);

  /** My message's new text (and its picture taken off): it replaces the message (never a new one); refused, the edit
   *  stays as it is. Empty only with a picture: it stays alone, or « Image retirée » when taken off. */
  async function saveEdit(edit: Editing) {
    const text = edit.text.trim();
    if (!text && !d.editPicture) return note('Le message ne peut pas être vide.');
    d.hideSuggestions();
    await loadCodes();
    if (useStore.getState().conn !== 'ok')
      return note('Reconnexion en cours : réessaie quand le salon sera de retour.');
    const r = await request('chat:edit', {
      id: edit.id,
      ...written(text),
      removeMedia: !!edit.removeMedia,
    });
    if (!r.ok) return note(r.error);
    d.endEdit();
    d.clearPicked();
    note('');
    refocus();
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (d.edit) return saveEdit(d.edit);
    const text = d.draft.trim(),
      a = d.files.attach;
    if ((!text && !a) || d.files.sending) return;
    d.hideSuggestions();
    if (text.startsWith('/')) {
      await command(text);
      refocus();
      return;
    }
    await loadCodes();
    if (useStore.getState().conn !== 'ok')
      return note('Reconnexion en cours : ton message partira quand le salon sera de retour.');
    const body = { ...written(text), replyTo: d.replyTo?.id ?? null };
    // gone from the device as it leaves: the panel closed before the server answers must not find it again (sent twice)
    d.storeDraft('');
    let r: { ok: boolean; error?: string };
    if (!a) r = await request('chat:send', body);
    else {
      // the picture, with the text written (or alone)
      d.files.setSending(true);
      if (a.kind === 'image') {
        const up = await upload('chat', a.file);
        r = up.ok ? await request('chat:send-image', { mediaId: up.value.id, ...body }) : up;
      } else if (a.kind === 'sticker') r = await request('chat:send-sticker', { id: a.id, ...body });
      else r = await request('chat:send-gif', { gif: a.gif, ...body });
      d.files.setSending(false);
    }
    if (!r.ok) {
      d.storeDraft(d.draft); // not sent: kept again, as it still is in the field
      return note(r.error ?? '');
    }
    // emptied only if it still holds what left: a next message typed while the server answered is kept
    if ((d.inputRef.current?.value ?? '').trim() === text) d.setDraft('');
    d.setReplyTo(null);
    d.clearPicked();
    d.files.dropAttach();
    note('');
    refocus();
  }

  return { send, command };
}
