// The message being written: what is suggested as it is typed — the emoji of a `:co` (lib/emoji.ts suggest), the
// commands after « / » and their arguments (features/chat/commands: « menu » after /activity runs it at once),
// « @everyone », « @activity » and the members after « @ » (openspec: add-mentions) — and taken with the keyboard
// (↑ ↓, Entrée or Tab, Échap) or a click; an emoji of the picker written at the caret. Only the commands that serve
// here are suggested (openspec: update-chat-commands, decision 10). ↑ in the empty field, nothing suggested, edits my
// last message still editable (openspec: add-message-edit, « La flèche du haut »).
// While editing my message (openspec: add-message-edit), no command (`plain`): « / » is text, Échap cancels the edit;
// the image viewer's reply (add-image-viewer) has no command either.
import type { KeyboardEvent, RefObject } from 'react';
import type { RichInputHandle } from '../../../design';
import { useStore } from '../../../app/store';
import { applyEmojiSuggestion, suggest, type CustomEmoji, type Suggestion } from '../../../lib/emoji';
import { argSuggestions, commandSuggestions, isComplete } from '../commands';
import {
  activityHint,
  applyMention,
  mentionQuery,
  mentionSuggestions,
  specialSuggestions,
} from '../../../lib/mentions';
import type { Suggestions } from '../../pickers/Suggestions';
import { commandContext } from './useSend';

interface DraftDeps {
  draft: string;
  setDraft: (text: string) => void;
  inputRef: RefObject<RichInputHandle | null>;
  custom: CustomEmoji[];
  suggestions: Suggestions;
  /** A command written out, taken from the suggestions: sent. */
  command: (text: string) => Promise<void>;
  /** Escape with nothing suggested: no longer an edit, or a reply (true when there was one). */
  cancel: () => boolean;
  /** No command: « / » is text (my message being edited, a reply from the image viewer). */
  plain: boolean;
  /** A member taken from the suggestions after « @ »: he is the one meant by that name when the message is sent. */
  onMention: (who: { id: string; name: string }) => void;
  /** ↑ in the empty field: my last message still editable is edited (true), unless none or an edit or a reply is
   *  already open (false). None: ↑ is the field's (the image viewer's reply). */
  editLast?: () => boolean;
}

export function useDraft(d: DraftDeps) {
  const sg = d.suggestions;
  /** The field's text written and its caret put at `at` (default: the end) at once, before the next key: a key typed
   *  right after Tab or Entrée lands after what was taken, not where the caret was a frame earlier (React then finds
   *  the same value, and leaves the caret). The focus comes back a frame later if a closing menu took it. */
  const write = (text: string, at = text.length) => {
    const input = d.inputRef.current;
    if (input) {
      input.focus();
      input.setValue(text, at);
    }
    d.setDraft(text);
    requestAnimationFrame(() => {
      const field = d.inputRef.current,
        el = field?.element;
      if (field && el && el.ownerDocument.activeElement !== el) field.focus();
    });
  };

  function onType(v: string) {
    d.setDraft(v);
    const input = d.inputRef.current!,
      field = input.element!,
      st = useStore.getState();
    const ctx = d.plain || !v.startsWith('/') ? null : commandContext();
    const args = ctx && argSuggestions(v, ctx);
    if (args) return args.length ? sg.show(args, field) : sg.hide();
    const commands = ctx && commandSuggestions(v, ctx);
    if (commands?.length) return sg.show(commands, field);
    const before = v.slice(0, input.selectionStart ?? v.length);
    const q = v.startsWith('/') && !d.plain ? null : mentionQuery(before);
    if (q !== null) {
      const me = st.account?.id ?? '';
      const items = st.room
        ? [...specialSuggestions(q, activityHint(st.room, me)), ...mentionSuggestions(q, st.room.members, me)]
        : [];
      if (items.length) return sg.show(items, field);
    }
    const m = before.match(/(?:^|\s):([a-z0-9_+-]{2,})$/);
    if (m) {
      const items = suggest(m[1]!, d.custom);
      if (items.length) return sg.show(items, field);
    }
    sg.hide();
  }

  /** A suggestion taken: an argument (the message so far, then what can follow it; one that runs its command, or the
   *  command written out: sent), a command, or an emoji's code. */
  function complete(s: Suggestion) {
    const draft = d.draft,
      at = d.inputRef.current?.selectionStart ?? draft.length;
    if (s.fill !== undefined) {
      if (s.fill === draft || s.run) {
        sg.hide();
        void d.command(s.fill);
        return;
      }
      onType(s.fill);
      return write(s.fill);
    }
    if (draft.startsWith('/') && !d.plain) {
      onType(`/${s.code} `);
      return write(`/${s.code} `);
    }
    if (s.who) d.onMention({ id: s.who.id, name: s.code });
    const before =
      s.who || s.special !== undefined
        ? applyMention(draft.slice(0, at), s.code)
        : applyEmojiSuggestion(draft.slice(0, at), s);
    sg.hide();
    write(before + draft.slice(at), before.length);
  }

  function onKey(e: KeyboardEvent) {
    const cur = sg.current;
    if (sg.isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        return sg.move(e.key === 'ArrowDown' ? 1 : -1);
      }
      const draft = d.draft.trim();
      // a command, or its arguments, written out: Entrée sends it
      if (e.key === 'Enter' && cur?.cmd !== undefined && !cur.arg && draft.toLowerCase() === `/${cur.code}`)
        return sg.hide();
      if (e.key === 'Enter' && cur?.arg && (cur.fill?.trim() === draft || isComplete(d.draft, commandContext()!)))
        return sg.hide();
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (cur) complete(cur);
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        return sg.hide();
      }
    }
    if (e.key === 'Escape' && d.cancel()) e.stopPropagation();
    if (e.key === 'ArrowUp' && !d.draft && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && d.editLast?.())
      e.preventDefault();
  }

  /** An emoji from the picker: at the caret (replacing the selection), the caret after it. */
  function insert(emoji: string) {
    const input = d.inputRef.current!,
      v = input.value,
      a = input.selectionStart ?? v.length,
      b = input.selectionEnd ?? a;
    write(v.slice(0, a) + emoji + v.slice(b), a + emoji.length);
  }

  return { onType, complete, onKey, insert };
}
