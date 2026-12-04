// The cards of the export window (openspec add-draw-app, « Exporter et envoyer », « Sortie mise en avant »): the return
// path's first, in colour, then the chat, the room's stickers and emoji. Each renders its own picture when the window
// opens (the size shown is the one of the file sent), and sends it through the chat's and the library's pipes (send.ts).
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
import { asFile, emojiNameProblem, OUTPUTS, RENDERERS, type OutputSpec } from './outputs';
import { addToLibrary, sendToChat } from './send';
import type { Runner } from './useRunner';
import { useRender } from './useRender';

export interface CardProps extends Runner {
  handle: RefObject<DrawEditorHandle | null>;
  /** The project's name: the files' and the emoji's. */
  name: string;
  /** What the work is made of when the window opened. */
  info: DrawInfo;
}

const NO_ROOM = 'Pas de salon : rien ne peut y être envoyé.';
const useOutput = (handle: CardProps['handle'], spec: OutputSpec) =>
  useRender(handle, spec.id, h => RENDERERS[spec.kind](h, spec));

export function ReturnCard({ back, onDone, ...p }: CardProps & { back: ReturnPath; onDone(): void }) {
  const render = useOutput(p.handle, OUTPUTS.chat);
  const [error, setError] = useState('');
  const send = async () => {
    if (render.state !== 'done') return;
    const file = asFile(render.blob, fileName(p.name, 'webp'));
    const failed = await p.run('return', () => back.deliver(file), back.done ?? 'Dessin envoyé');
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
  const render = useOutput(p.handle, OUTPUTS.chat);
  return (
    <OutputCard
      title="Envoyer dans le chat"
      help={`${OUTPUTS.chat.side} px`}
      action="Envoyer"
      onAction={() => {
        if (render.state === 'done')
          void p.run('chat', () => sendToChat(asFile(render.blob, fileName(p.name, 'webp'))), 'Dessin envoyé');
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
  const render = useOutput(p.handle, OUTPUTS.sticker);
  const full = have !== null && have >= LIBRARY_LIMITS.stickers;
  const reason =
    have === null ? NO_ROOM : full ? 'La bibliothèque du salon est pleine : supprime un sticker.' : undefined;
  const add = () => {
    if (render.state !== 'done') return;
    const { width, height } = fitSide(p.info, OUTPUTS.sticker.side);
    const file = asFile(render.blob, fileName(p.name, 'webp'));
    void p.run(
      'sticker',
      () => addToLibrary(file, { w: width, h: height }, { kind: 'stickers', send }),
      send ? 'Sticker ajouté et envoyé' : 'Sticker ajouté',
    );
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
  const render = useOutput(p.handle, OUTPUTS.emoji);
  const names = taken ?? [];
  const name = chosen ?? suggestName(p.name, names);
  const problem = emojiNameProblem(name, names);
  const full = taken !== null && taken.length >= LIBRARY_LIMITS.emoji;
  const reason = taken === null ? NO_ROOM : 'La bibliothèque du salon est pleine : supprime un emoji.';
  const add = () => {
    if (render.state !== 'done') return;
    const { width, height } = fitSide(p.info, OUTPUTS.emoji.side);
    const file = asFile(render.blob, fileName(name, 'webp'));
    void p.run('emoji', () => addToLibrary(file, { w: width, h: height }, { kind: 'emoji', name }), `:${name}: ajouté`);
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
