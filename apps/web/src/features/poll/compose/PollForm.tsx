// A player writes a poll in the Sondage's composer (openspec: poll-activity, add-poll-app): the question, the kind of
// answer, then the choices (each with an optional picture) or the propositions of the gradient, whose shape is
// previewed.
import { Fragment, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Poll } from '@slopesque/engines';
import { useStore } from '../../../app/store';
import { Button, Field, FileInput, Note, Segmented, Stack, TextInput, useSortable } from '../../../design';
import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';
import { GifPicker } from '../../pickers/gifs/GifPicker';
import { ChoiceRow, ChoiceStickers, type MediaKind, type MediaTarget } from './ChoiceRow';
import { Gradient } from '../Gradient';
import * as M from '../model';
import { useChoiceMedia } from './useChoiceMedia';

const KINDS = (Object.keys(Poll.POLL_KINDS) as M.PollKind[]).map(k => ({ value: k, label: Poll.POLL_KINDS[k].name }));

interface PollFormProps {
  draft: M.Draft;
  onDraft: Dispatch<SetStateAction<M.Draft>>;
  /** A problem to say (a file that isn't an image, the poll refused…). */
  note: string;
  onNote: (s: string) => void;
}

export function PollForm({ draft, onDraft, note, onNote }: PollFormProps) {
  const stickers = useStore(s => s.room!.stickers);
  const [menu, setMenu] = useState<number | null>(null), // the choice whose "+" menu is open
    [stickersFor, setStickersFor] = useState<number | null>(null); // the choice whose room stickers are shown
  const file = useRef<HTMLInputElement>(null), // the hidden file field (+ → Image)
    media = useChoiceMedia(file, onDraft, onNote);
  const { gif, emoji } = media,
    n = draft.choices.length,
    withPics = draft.kind === 'choices';
  const { attach, handleProps, live } = useSortable({
    count: n,
    onMove: (from, to) => onDraft(d => M.moveChoice(d, from, to)),
    describe: (to, count) => `${draft.kind === 'gradient' ? 'Proposition' : 'Choix'} ${to + 1} sur ${count}`,
    onGrab: () => {
      setMenu(null);
      setStickersFor(null);
    },
  });
  const alert = note ? <Note tone="alert">{note}</Note> : null;

  const onMedia = (i: number, kind: MediaKind, at: MediaTarget) => {
    const key = draft.keys[i];
    if (kind === 'file') media.pickFile(key);
    else if (kind === 'gif') media.pickGif(key, at);
    else if (kind === 'sticker') setStickersFor(i);
    else media.pickEmoji(key, at);
  };
  const remove = (i: number) => {
    onDraft(d => M.removeChoice(d, i));
    setMenu(null);
    setStickersFor(null);
  };

  return (
    <div className="poll-compose">
      <Field label="Question">
        <TextInput
          data-poll="question"
          value={draft.question}
          maxLength={120}
          placeholder="Ta question"
          autoComplete="off"
          onChange={e => onDraft(d => M.setQuestion(d, e.target.value))}
        />
      </Field>
      <Field as="div" label="Type de réponse" help={Poll.POLL_KINDS[draft.kind].help}>
        <Segmented
          size="lg"
          fill
          label="Type de réponse"
          options={KINDS}
          value={draft.kind}
          onChange={k => onDraft(d => M.setKind(d, k))}
        />
      </Field>
      {draft.kind === 'free' ? (
        alert
      ) : (
        <Field as="div" label={draft.kind === 'gradient' ? 'Propositions' : 'Choix'}>
          <Stack as="ol" gap={3} className="poll-inputs" ref={attach}>
            {draft.choices.map((c, i) => (
              <Fragment key={draft.keys[i]}>
                <ChoiceRow
                  i={i}
                  kind={draft.kind}
                  text={c}
                  pic={withPics ? (draft.pics[i] ?? null) : null}
                  removable={n > Poll.MIN_CHOICES}
                  menuOpen={menu === i}
                  onText={t => onDraft(d => M.setChoice(d, i, t))}
                  onMenu={open => {
                    setMenu(open ? i : null);
                    if (open) {
                      setStickersFor(null);
                      onNote('');
                    }
                  }}
                  onMedia={(kind, at) => onMedia(i, kind, at)}
                  onFile={f => void media.sendFile(draft.keys[i], f)}
                  onRemovePic={() => onDraft(d => M.setPic(d, i, null))}
                  onRemove={() => remove(i)}
                  handle={handleProps(i)}
                />
                {stickersFor === i && (
                  <ChoiceStickers
                    i={i}
                    stickers={stickers}
                    onPick={s => {
                      media.sticker(draft.keys[i], s);
                      setStickersFor(null);
                    }}
                    onClose={() => setStickersFor(null)}
                  />
                )}
              </Fragment>
            ))}
          </Stack>
          {live}
          {n < Poll.MAX_CHOICES && (
            <Button
              variant="ghost"
              size="sm"
              className="poll-add"
              data-action="poll-add"
              onClick={() => onDraft(M.addChoice)}
            >
              {`+ Ajouter ${draft.kind === 'gradient' ? 'une proposition' : 'un choix'}`}
            </Button>
          )}
          {withPics && (
            <Note>
              Une image par choix si tu veux (pas obligatoire) : + (image, GIF, sticker, emoji) ou glisse une image sur
              la ligne.
            </Note>
          )}
          {alert}
        </Field>
      )}
      {draft.kind === 'gradient' && (
        <div className="poll-preview">
          <Gradient choices={draft.choices} />
          <Note>{n === 2 ? 'Curseur entre les deux propositions.' : `Forme à ${n} coins (2D).`}</Note>
        </div>
      )}
      <FileInput ref={file} accept="image/*,.heic,.heif" onFiles={([f]) => void media.onFile(f)} />
      {gif && (
        <GifPicker
          key={gif.key}
          anchor={gif.anchor}
          onPick={g => media.chooseGif(gif.key, g)}
          onClose={media.closeGif}
        />
      )}
      {emoji && (
        <EmojiPicker
          anchor={emoji.anchor}
          keepOpen
          onPick={e => media.insertEmoji(emoji.key, emoji.input, e)}
          onClose={media.closeEmoji}
        />
      )}
    </div>
  );
}
