// The sheet of a sticker or an emoji (openspec add-stickers-app, « Fiche d'un sticker ou d'un emoji »), in place of the
// grid: « Tous les … » back, the picture as it is kept, its size and weight, who added and changed it, its actions.
// A sticker: Envoyer, Supprimer. An emoji: its `:name:` (a pencil), Envoyer, Insérer, Renommer (the name becomes a field
// in place), Supprimer. Offline, the actions are greyed. The confirmations are the app's (onAsk).
import type { FormEvent } from 'react';
import type { EmojiView, MemberView, StickerView } from '@slopesque/shared';
import { Button, Field, IconButton, InputGroup, RichText, TextInput } from '../../design';
import { EMOJI_NAME } from '@slopesque/shared/syntax';
import { formatBytes } from '../../lib/bytes';
import { insertEmoji, sendEmoji, sendSticker } from './actions';
import { Who, type ConfirmAsked } from './Confirms';

interface SheetProps {
  members: readonly MemberView[];
  me: string;
  /** Why the actions are greyed (offline), or ''. */
  off: string;
  onBack: () => void;
  onAsk: (a: ConfirmAsked) => void;
}

const Facts = ({ it }: { it: StickerView | EmojiView }) => (
  <p className="lib-facts">
    {it.w} × {it.h} · {formatBytes(it.bytes)}
    {it.animated ? ' · animé' : ''}
  </p>
);

export function StickerSheet({ it, members, me, off, onBack, onAsk }: SheetProps & { it: StickerView }) {
  return (
    <div className="lib-sheet" data-sheet="sticker">
      <Button variant="ghost" size="sm" icon="chevronLeft" className="lib-back" onClick={onBack}>
        Tous les stickers
      </Button>
      <div className="lib-preview is-sticker">
        <img src={it.src} width={it.w} height={it.h} alt="Sticker" />
      </div>
      <Facts it={it} />
      <Who it={it} members={members} me={me} />
      <div className="lib-actions">
        <Button
          icon="send"
          disabled={!!off}
          title={off || 'Envoyer ce sticker dans le chat'}
          onClick={() => void sendSticker(it.id)}
        >
          Envoyer
        </Button>
        <Button
          variant="danger"
          disabled={!!off}
          title={off || undefined}
          onClick={() => onAsk({ what: 'delete', tab: 'stickers', it })}
        >
          Supprimer
        </Button>
      </div>
    </div>
  );
}

export function EmojiSheet({
  it,
  taken,
  renaming,
  onRenaming,
  members,
  me,
  off,
  onBack,
  onAsk,
}: SheetProps & {
  it: EmojiView;
  taken: readonly string[];
  /** The new name being typed, or null. */
  renaming: { name: string; error: string } | null;
  onRenaming: (r: { name: string; error: string } | null) => void;
}) {
  const problem = (name: string) =>
    !EMOJI_NAME.test(name)
      ? 'Minuscules sans accent, chiffres et _, de 2 à 24 caractères.'
      : name !== it.name && taken.includes(name)
        ? `« ${name} » est déjà le nom d’un emoji du salon.`
        : '';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!renaming) return;
    const error = problem(renaming.name);
    if (error) return onRenaming({ ...renaming, error });
    if (renaming.name === it.name) return onRenaming(null);
    onAsk({ what: 'rename', tab: 'emoji', it, to: renaming.name });
  };
  const startRename = () => onRenaming({ name: it.name, error: '' });
  return (
    <div className="lib-sheet" data-sheet="emoji">
      <Button variant="ghost" size="sm" icon="chevronLeft" className="lib-back" onClick={onBack}>
        Tous les emoji
      </Button>
      <div className="lib-preview is-emoji">
        <img src={it.url} width={it.w} height={it.h} alt={`:${it.name}:`} />
      </div>
      {renaming ? (
        <form className="lib-rename" onSubmit={submit}>
          <Field
            label="Nouveau nom"
            error={renaming.error || undefined}
            help={renaming.error ? undefined : 'Minuscules, chiffres et _, de 2 à 24 caractères.'}
          >
            <InputGroup addon=":" tone={renaming.error ? 'danger' : 'neutral'} className="lib-name-input">
              <TextInput
                value={renaming.name}
                autoFocus
                autoComplete="off"
                spellCheck={false}
                maxLength={24}
                aria-invalid={!!renaming.error}
                onChange={e => onRenaming({ name: e.target.value.toLowerCase(), error: '' })}
                onKeyDown={e => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    onRenaming(null);
                  }
                }}
              />
            </InputGroup>
          </Field>
          <div className="lib-actions">
            <Button variant="ghost" type="button" onClick={() => onRenaming(null)}>
              Annuler
            </Button>
            <Button type="submit" disabled={!!off || !!renaming.error} title={off || undefined}>
              Renommer
            </Button>
          </div>
        </form>
      ) : (
        <div className="lib-name-row">
          <b className="lib-name">:{it.name}:</b>
          <IconButton icon="pencil" label="Renommer" size="sm" disabled={!!off} onClick={startRename} />
        </div>
      )}
      <Facts it={it} />
      <Who it={it} members={members} me={me} />
      {!renaming && (
        <>
          <p className="lib-sample">
            Dans un message : <RichText text={`bonne nuit :${it.name}:`} custom={[it]} />
          </p>
          <div className="lib-actions">
            <Button
              icon="send"
              disabled={!!off}
              title={off || `Envoyer :${it.name}: dans le chat`}
              onClick={() => void sendEmoji(it.name)}
            >
              Envoyer
            </Button>
            <Button
              variant="ghost"
              icon="chat"
              disabled={!!off}
              title={off || `Écrire :${it.name}: dans le champ du chat`}
              onClick={() => insertEmoji(it.name)}
            >
              Insérer
            </Button>
            <Button variant="ghost" icon="pencil" disabled={!!off} title={off || undefined} onClick={startRename}>
              Renommer
            </Button>
            <Button
              variant="danger"
              disabled={!!off}
              title={off || undefined}
              onClick={() => onAsk({ what: 'delete', tab: 'emoji', it })}
            >
              Supprimer
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
