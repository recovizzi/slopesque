// The review list of the Stickers et emoji app (openspec add-stickers-app, « Ajouter des images »), in place of the
// grid: a card per file — Sticker or Emoji, its name and weight, ✕ to leave it out, its preview at the size it will be
// kept at; an emoji's name (suggested from the file, checked), a sticker's « Envoyer aussi dans le chat »; the error
// of a file that can't be a picture, or the server's refusal. The bottom band (ReviewFoot): what goes, Annuler, Ajouter.
import { Button, Checkbox, Field, IconButton, InputGroup, Note, Panel, Segmented, TextInput, cls } from '../../design';
import { KEPT_SIDE, keptSize, nameProblem, overLimit, summary, type Pending } from './model';
import { formatBytes } from '../../lib/bytes';
import type { LibraryTab } from './open';
import type { Review } from './useReview';

const KINDS: { value: LibraryTab; label: string }[] = [
  { value: 'stickers', label: 'Sticker' },
  { value: 'emoji', label: 'Emoji' },
];

function Card({ p, review, taken }: { p: Pending; review: Review; taken: readonly string[] }) {
  const emoji = p.kind === 'emoji',
    kept = keptSize(p.w, p.h, KEPT_SIDE[p.kind]);
  const problem = nameProblem(p, review.list, taken);
  const said = p.error || p.failed;
  return (
    <Panel className={cls('lib-new', emoji && 'is-emoji')} pad="sm" data-pending={p.file.name}>
      <div className="lib-new-top">
        <Segmented
          size="xs"
          label="Ajouter en"
          value={p.kind}
          onChange={kind => review.update(p.key, { kind })}
          options={KINDS}
        />
        <span className="lib-new-file" title={p.file.name}>
          {p.file.name} · {formatBytes(p.file.size)}
        </span>
        <IconButton
          icon="close"
          label="Ne pas ajouter cette image"
          size="sm"
          disabled={review.busy}
          onClick={() => review.drop(p.key)}
        />
      </div>
      <div className="lib-new-main">
        {p.preview && (
          <div className={cls('lib-preview', emoji ? 'is-emoji' : 'is-sticker')}>
            <img src={p.url} width={kept.w} height={kept.h} alt="Aperçu" />
          </div>
        )}
        <div className="lib-new-side">
          {p.error ? null : emoji ? (
            <Field
              label="Nom (s’écrit :nom: dans le chat)"
              error={problem || undefined}
              help={problem ? undefined : 'Proposé d’après le nom du fichier.'}
            >
              <InputGroup addon=":" tone={problem ? 'danger' : 'neutral'} className="lib-name-input">
                <TextInput
                  value={p.name}
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={24}
                  aria-invalid={!!problem}
                  onChange={e => review.update(p.key, { name: e.target.value.toLowerCase() })}
                />
              </InputGroup>
            </Field>
          ) : (
            <Checkbox
              label="Envoyer aussi dans le chat"
              checked={p.send}
              onChange={send => review.update(p.key, { send })}
            />
          )}
          {p.preview && (
            <p className="lib-facts">
              Gardé en {kept.w} × {kept.h}
              {p.animated ? ' · animé' : ''}
            </p>
          )}
          {said && <Note tone="danger">{said}</Note>}
        </div>
      </div>
    </Panel>
  );
}

export function ReviewList({ review, taken }: { review: Review; taken: readonly string[] }) {
  const n = review.list.length;
  return (
    <div className="lib-adding">
      <div className="lib-adding-head">
        <b>{n === 1 ? 'Ajouter 1 image' : `Ajouter ${n} images`}</b>
        <Note>Chacune telle qu’elle sera gardée. Choisis sticker ou emoji ; un GIF reste animé.</Note>
      </div>
      {review.list.map(p => (
        <Card key={p.key} p={p} review={review} taken={taken} />
      ))}
    </div>
  );
}

/** Why the list can't go yet, or '': a file that can't be a picture, a name to correct, too many for the room left. */
export function blocked(list: readonly Pending[], taken: readonly string[], have: Record<LibraryTab, number>) {
  if (list.some(p => p.error)) return 'Retire les images refusées de la liste.';
  if (list.some(p => nameProblem(p, list, taken))) return 'Un nom est à corriger.';
  return overLimit(list, have);
}

export function ReviewFoot({
  review,
  why,
  off,
  onSubmit,
}: {
  review: Review;
  why: string;
  off: string;
  onSubmit: () => void;
}) {
  const n = review.list.length;
  return (
    <div className="lib-foot">
      <Note className="lib-foot-note" tone={why && why !== 'Un nom est à corriger.' ? 'alert' : 'note'}>
        {why && why !== 'Un nom est à corriger.' ? why : summary(review.list)}
      </Note>
      <Button variant="ghost" disabled={review.busy} onClick={review.clear}>
        Annuler
      </Button>
      <Button disabled={!!(why || off) || review.busy} title={off || why || undefined} onClick={onSubmit}>
        {review.busy ? 'Ajout…' : n === 1 ? 'Ajouter l’image' : `Ajouter les ${n}`}
      </Button>
    </div>
  );
}
