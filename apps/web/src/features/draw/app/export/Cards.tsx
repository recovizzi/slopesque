// The cards of the export window (openspec add-draw-app, « Exporter et envoyer », « Sortie mise en avant »): the return
// path's first, in colour, then the chat, the room's stickers and emoji. Each renders its own picture when the window
// opens (the size shown is the one of the file sent; an animation's estimated, its file made when it is sent), and
// sends it through the chat's and the library's pipes (send.ts).
import { useState, type RefObject } from 'react';
import { fitSide } from '@slopesque/draw';
import { LIBRARY_LIMITS } from '@slopesque/shared';
import { suggestName } from '../../../../lib/emoji';
import { useStore } from '../../../../app/store';
import { Checkbox, Field, TextInput } from '../../../../design';
import type { ReturnPath } from '../../../apps/open';
import type { DrawEditorHandle, DrawInfo } from '../../editor';
import { fileName } from '../model';
import { OutputCard } from './OutputCard';
import { asFile, emojiNameProblem, kindOf, OUTPUTS, RENDERERS, type OutputSpec } from './outputs';
import { addToLibrary, sendToChat } from './send';
import type { Runner } from './useRunner';
import { useRender, type Render } from './useRender';

export interface CardProps extends Runner {
  handle: RefObject<DrawEditorHandle | null>;
  /** The project's name: the files' and the emoji's. */
  name: string;
  /** What the work is made of when the window opened. */
  info: DrawInfo;
}

const NO_ROOM = 'Pas de salon : rien ne peut y être envoyé.';
/** An output's render: its file, or an animation's estimated weight. */
const useOutput = ({ handle, info }: CardProps, spec: OutputSpec) =>
  useRender(handle, spec.id, h =>
    kindOf(spec, info) === 'animation' ? h.animationWeight({ maxSide: spec.side }) : RENDERERS[spec.kind](h, spec),
  );

/** The file an output sends: the one rendered, or an animation's made now. */
async function fileOf(p: CardProps, spec: OutputSpec, render: Render, name: string): Promise<File | null> {
  const h = p.handle.current;
  const blob =
    render.state === 'done'
      ? render.blob
      : render.state === 'estimated' && h
        ? await RENDERERS.animation(h, spec)
        : null;
  return blob && asFile(blob, name);
}

const ready = (r: Render) => r.state === 'done' || r.state === 'estimated';

export function ReturnCard({ back, onDone, ...p }: CardProps & { back: ReturnPath; onDone(): void }) {
  const render = useOutput(p, OUTPUTS.chat);
  const [error, setError] = useState('');
  const send = async () => {
    if (!ready(render)) return;
    const deliver = async () => {
      const file = await fileOf(p, OUTPUTS.chat, render, fileName(p.name, 'webp'));
      return file ? back.deliver(file) : 'Le rendu a échoué.';
    };
    const failed = await p.run('return', deliver, back.done ?? 'Dessin envoyé');
    setError(failed ?? '');
    if (!failed) onDone();
  };
  return (
    <OutputCard
      forward
      title={back.label}
      icon={back.icon}
      action="Envoyer"
      onAction={() => void send()}
      busy={p.busy === 'return'}
      locked={p.busy !== null}
      render={render}
      limit={OUTPUTS.chat.limit}
      error={error}
    />
  );
}

export function ChatCard(p: CardProps) {
  const connected = useStore(s => s.room !== null);
  const render = useOutput(p, OUTPUTS.chat);
  const send = async () => {
    const file = await fileOf(p, OUTPUTS.chat, render, fileName(p.name, 'webp'));
    return file ? sendToChat(file) : 'Le rendu a échoué.';
  };
  return (
    <OutputCard
      title="Envoyer dans le chat"
      help={`${OUTPUTS.chat.side} px`}
      action="Envoyer"
      onAction={() => {
        if (ready(render)) void p.run('chat', send, 'Dessin envoyé');
      }}
      busy={p.busy === 'chat'}
      locked={p.busy !== null}
      reason={connected ? undefined : NO_ROOM}
      render={render}
      limit={OUTPUTS.chat.limit}
    />
  );
}

export function StickerCard(p: CardProps) {
  const have = useStore(s => s.room?.stickers.length ?? null);
  const [send, setSend] = useState(false);
  const render = useOutput(p, OUTPUTS.sticker);
  const full = have !== null && have >= LIBRARY_LIMITS.stickers;
  const reason =
    have === null ? NO_ROOM : full ? 'La bibliothèque du salon est pleine : supprime un sticker.' : undefined;
  const add = () => {
    if (!ready(render)) return;
    const { width, height } = fitSide(p.info, OUTPUTS.sticker.side);
    const job = async () => {
      const file = await fileOf(p, OUTPUTS.sticker, render, fileName(p.name, 'webp'));
      return file ? addToLibrary(file, { w: width, h: height }, { kind: 'stickers', send }) : 'Le rendu a échoué.';
    };
    void p.run('sticker', job, send ? 'Sticker ajouté et envoyé' : 'Sticker ajouté');
  };
  return (
    <OutputCard
      title="Ajouter aux stickers du salon"
      help={`${OUTPUTS.sticker.side} px${have === null ? '' : ` · ${have}/${LIBRARY_LIMITS.stickers} ${have > 1 ? 'stickers' : 'sticker'}`}`}
      action="Ajouter"
      onAction={add}
      busy={p.busy === 'sticker'}
      locked={p.busy !== null}
      reason={reason}
      render={render}
      limit={OUTPUTS.sticker.limit}
    >
      <Checkbox label="et l’envoyer dans le chat" checked={send} onChange={setSend} />
    </OutputCard>
  );
}

export function EmojiCard(p: CardProps) {
  const emoji = useStore(s => s.room?.emoji ?? null);
  const taken = emoji && emoji.map(e => e.name);
  const [chosen, setChosen] = useState<string | null>(null);
  const render = useOutput(p, OUTPUTS.emoji);
  const names = taken ?? [];
  const name = chosen ?? suggestName(p.name, names);
  const problem = emojiNameProblem(name, names);
  const full = taken !== null && taken.length >= LIBRARY_LIMITS.emoji;
  const reason = taken === null ? NO_ROOM : 'La bibliothèque du salon est pleine : supprime un emoji.';
  const add = () => {
    if (!ready(render)) return;
    const { width, height } = fitSide(p.info, OUTPUTS.emoji.side);
    const job = async () => {
      const file = await fileOf(p, OUTPUTS.emoji, render, fileName(name, 'webp'));
      return file ? addToLibrary(file, { w: width, h: height }, { kind: 'emoji', name }) : 'Le rendu a échoué.';
    };
    void p.run('emoji', job, `:${name}: ajouté`);
  };
  return (
    <OutputCard
      title="Ajouter aux emoji du salon"
      help={`${OUTPUTS.emoji.side} px${taken === null ? '' : ` · ${taken.length}/${LIBRARY_LIMITS.emoji} emoji`}`}
      action="Ajouter"
      onAction={add}
      busy={p.busy === 'emoji'}
      locked={p.busy !== null}
      reason={full || taken === null ? reason : undefined}
      disabled={problem !== ''}
      render={render}
      limit={OUTPUTS.emoji.limit}
    >
      <Field label="Nom" error={problem}>
        <TextInput value={name} maxLength={24} onChange={e => setChosen(e.target.value.toLowerCase())} />
      </Field>
    </OutputCard>
  );
}
