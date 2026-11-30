// What the chat's field sends (openspec: chat-activity): a message (its `:codes:` as emoji, the message it answers,
// the picture waiting with it, who it mentions — openspec: add-mentions), or a command — /activity, /hote, /credit-social, /kick, /effet — that is not a message
// to everyone: what fails is said to me only (the store's note). While editing my message (openspec: add-message-edit),
// its new text replaces it instead (no command, no picture added), its picture taken off with it when asked.
import type { FormEvent, RefObject } from 'react';
import { findMentions, type MessageView } from '@slopesque/shared';
import { request, upload } from '../../../app/net';
import { useStore } from '../../../app/store';
import { expandCodes, loadCodes, type CustomEmoji } from '../../../lib/emoji';
import { parseActivity, parseCredit, parseEffect } from '../../../lib/commands';
import { lightImage } from '../../../lib/light-image';
import { chooseActivity } from '../actions';
import { parseCommand, screamEmoji } from '../commands';
import type { Attachments } from './useAttachments';

/** A window opened by a command: /activity (on a kind, or the kinds), /credit-social (for a player, or the list). */
export type ChatModal = { kind: 'activity'; at: string | null } | { kind: 'credit'; to?: string } | null;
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
  inputRef: RefObject<HTMLInputElement | null>;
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

export function useSend(d: SendDeps) {
  const note = (text: string) => useStore.getState().set({ note: text });
  const fail = (r: { ok: boolean; error?: string }) => !r.ok && note(r.error ?? '');
  /** The field focused again once sent (from the field or « Envoyer »), unless the player went on elsewhere while
   *  the server answered — into the first field of the activity a command opened: a late answer must not take it. */
  const refocus = () => {
    const input = d.inputRef.current,
      at = input?.ownerDocument.activeElement;
    if (input && (!at || at === input.ownerDocument.body || input.form?.contains(at))) input.focus();
  };

  async function command(text: string) {
    const { name, word, arg } = parseCommand(text);
    const room = useStore.getState().room!,
      me = useStore.getState().account!.id;
    d.setDraft('');
    note('');
    if (name === 'activity') {
      if (!arg) return d.onModal({ kind: 'activity', at: null });
      const a = parseActivity(arg);
      if (!a)
        note(
          `Activité inconnue : « ${arg} ». Par exemple : /activity chat, /activity sondage, /activity cartes tarot, ` +
            '/activity demi-disque amphitheatre.',
        );
      else if ('kind' in a) d.onModal({ kind: 'activity', at: a.kind });
      else await chooseActivity(a.choice);
    } else if (name === 'credit') {
      if (!arg) return d.onModal({ kind: 'credit' });
      const c = parseCredit(
        arg,
        room.members.filter(m => m.id !== me),
      );
      if (!c.to)
        return note(
          `Joueur inconnu : « ${c.name} ». Par exemple : /credit-social ${room.members.find(m => m.id !== me)?.name ?? 'Léa'} +100.`,
        );
      if (c.delta === null || c.delta === 0) return d.onModal({ kind: 'credit', to: c.to.id });
      fail(await request('credit:give', { to: c.to.id, delta: c.delta }));
    } else if (name === 'effect') {
      if (!arg)
        return note(
          'Effets : /effet firework, /effet confetti (ou confetti Léa), /effet hit Léa, /effet tomato Léa, ' +
            '/effet hammer Léa, /effet screamer.',
        );
      const e = parseEffect(arg, room.members);
      if ('error' in e) return note(e.error);
      if (e.kind === 'screamer') return scream(screamEmoji(arg));
      fail(await request('effect:play', { kind: e.kind, target: e.target?.id ?? null, pic: null }));
    } else if (name === 'host') {
      // refused while the host is here or away for less than 5 min: the server writes why, and when it will work
      const r = await request('host:ask');
      note(!r.ok ? r.error : r.value === 'already' ? "Tu es déjà l'hôte." : '');
    } else if (name === 'kick') fail(await request('kick:ask', { name: arg || null }));
    else note(`Commande inconnue : /${word}. Commandes : /activity, /hote, /kick, /credit-social, /effet.`);
  }

  /** /effet screamer: the picture waiting above the field (an image goes once, made light, never stored), or an emoji. */
  async function scream(emoji: string | null) {
    const a = d.files.attach;
    let pic: { kind: 'image' | 'sticker' | 'gif' | 'emoji'; value: string } | null = null;
    if (a?.kind === 'image') {
      d.files.setSending(true);
      const data = await lightImage(a.file);
      d.files.setSending(false);
      if (!data) return note('Cette image ne peut pas partir en screamer.');
      pic = { kind: 'image', value: data };
    } else if (a?.kind === 'sticker') pic = { kind: 'sticker', value: a.id };
    else if (a?.kind === 'gif') pic = { kind: 'gif', value: a.gif.url };
    else if (emoji) pic = { kind: 'emoji', value: emoji };
    if (!pic)
      return note(
        "Ajoute d'abord une image (+ → Fichier, Sticker ou GIF) : elle partira en screamer. Ou /effet screamer 😱.",
      );
    const r = await request('effect:play', { kind: 'screamer', target: null, pic });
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
        r = up.ok ? await request('chat:media', { mediaId: up.value.id, ...body }) : up;
      } else if (a.kind === 'sticker') r = await request('sticker:send', { id: a.id, ...body });
      else r = await request('chat:gif', { gif: a.gif, ...body });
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
