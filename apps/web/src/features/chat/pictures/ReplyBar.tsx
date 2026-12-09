// The image viewer's reply bar, at the bottom of its area (openspec: add-image-viewer): a field with the chat field's
// suggestions (`:co` emoji, « @ » mentions; no command: « / » is text), « + » for the emoji only (the chat's emoji
// picker) and « Envoyer ». It answers the picture's message (its quote above the reply), or reacts to it with a single
// emoji (one I already gave: a reply); the viewer stays open, the field empties, a Toast confirms. Its text is not
// kept on the device. On the glass surface of the round buttons (a dark field, light text). The Toasts stand above it
// (data-toast-floor).
import { useMemo, useRef, useState, type FormEvent } from 'react';
import type { MessageView } from '@slopesque/shared';
import { Glass, IconButton, RichInput, type RichInputHandle } from '../../../design';
import type { CustomEmoji } from '../../../lib/emoji';
import { customEmojiSpans } from '../../../lib/rich-text';
import { SuggestionList, useSuggestions } from '../../pickers/Suggestions';
import { useDraft } from '../composer/useDraft';
import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';
import { replyToPicture } from './reply';

const noCommand = async () => undefined,
  nothingToCancel = () => false;

interface ReplyBarProps {
  m: MessageView;
  custom: CustomEmoji[];
  /** The emoji picker opened (true) or closed. */
  onBusy: (busy: boolean) => void;
}

export function ReplyBar({ m, custom, onBusy }: ReplyBarProps) {
  const inputRef = useRef<RichInputHandle>(null);
  const [text, setText] = useState(''),
    [picked, setPicked] = useState<{ id: string; name: string }[]>([]),
    [emoji, setEmoji] = useState<Element | null>(null),
    [sending, setSending] = useState(false);
  const suggestions = useSuggestions();
  const pictures = useMemo(() => (t: string) => customEmojiSpans(t, custom), [custom]);
  const typing = useDraft({
    draft: text,
    setDraft: setText,
    inputRef,
    custom,
    suggestions,
    command: noCommand,
    cancel: nothingToCancel,
    plain: true,
    onMention: who => setPicked(list => [who, ...list.filter(x => x.name !== who.name)]),
  });
  const openEmoji = (at: Element | null) => {
    setEmoji(at);
    onBusy(!!at);
  };

  async function send(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || sending) return;
    suggestions.hide();
    setSending(true);
    const sent = await replyToPicture(m.id, t, custom, picked);
    setSending(false);
    if (!sent) return;
    // emptied only if it still holds what left (a next text typed meanwhile is kept)
    if ((inputRef.current?.value ?? '').trim() === t) setText('');
    setPicked([]);
  }

  return (
    <>
      <Glass as="form" className="viewer-reply" data-toast-floor="" onSubmit={(e: FormEvent) => void send(e)}>
        <RichInput
          ref={inputRef}
          name="viewer-reply"
          aria-label="Répondre à l'image"
          placeholder="Répondre à l'image…"
          pictures={pictures}
          maxLength={500}
          value={text}
          onChange={typing.onType}
          onKeyDown={typing.onKey}
          onBlur={suggestions.hide}
        />
        <IconButton
          icon="plus"
          label="Ajouter un emoji"
          tip
          aria-expanded={!!emoji}
          onClick={e => openEmoji(emoji ? null : e.currentTarget)}
        />
        <IconButton icon="send" label="Envoyer" tip type="submit" disabled={sending} />
      </Glass>
      <SuggestionList shown={suggestions.shown} onChoose={typing.complete} />
      {emoji && <EmojiPicker anchor={emoji} keepOpen onPick={typing.insert} onClose={() => openEmoji(null)} />}
    </>
  );
}
