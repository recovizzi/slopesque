// The confirmations of the Stickers et emoji app (openspec add-stickers-app, « Droits et confirmations »): deleting
// always asks; renaming or deleting a picture someone else added says who did, and its button says it is for the
// whole room. Each one shows its subject: the picture, who added it and who changed it.
import type { EmojiView, LibraryItem, MemberView, StickerView } from '@slopesque/shared';
import { ConfirmDialog } from '../../design';
import { dayOf, notMine, othersLine, whoName } from './model';

interface People {
  members: readonly MemberView[];
  me: string;
}

/** « Ajouté par Léa le 2 déc. », and « Modifié par Tom le 3 déc. » under it once it was changed. */
export function Who({ it, members, me }: People & { it: LibraryItem }) {
  return (
    <span className="lib-who">
      <span>
        Ajouté par <b>{whoName(it.by, members, me)}</b> le {dayOf(it.at)}
      </span>
      {it.updatedBy !== null && it.updatedAt !== null && (
        <span>
          Modifié par <b>{whoName(it.updatedBy, members, me)}</b> le {dayOf(it.updatedAt)}
        </span>
      )}
    </span>
  );
}

const Subject = ({ src, emoji, ...p }: People & { it: LibraryItem; src: string; emoji: boolean }) => (
  <div className="lib-subject">
    <img className={emoji ? 'is-emoji' : undefined} src={src} alt="" />
    <Who {...p} />
  </div>
);

type Asked =
  | { what: 'delete'; tab: 'stickers'; it: StickerView }
  | { what: 'delete'; tab: 'emoji'; it: EmojiView }
  | { what: 'rename'; tab: 'emoji'; it: EmojiView; to: string };
export type ConfirmAsked = Asked;

/** Renaming my own emoji asks nothing; renaming another's, and any deletion, ask. */
export const asksFirst = (a: Asked, me: string) => a.what === 'delete' || notMine(a.it, me);

export function LibraryConfirm({
  asked,
  busy,
  onConfirm,
  onCancel,
  ...people
}: People & { asked: Asked; busy: boolean; onConfirm: () => void; onCancel: () => void }) {
  const { members, me } = people,
    theirs = notMine(asked.it, me) ? `${othersLine(asked.tab, asked.it, members, me)} ` : '';
  const src = asked.tab === 'emoji' ? asked.it.url : asked.it.src;
  const subject = <Subject it={asked.it} src={src} emoji={asked.tab === 'emoji'} {...people} />;
  const room = theirs ? ' pour tout le salon' : '';
  const common = { busy, onConfirm, onCancel, subject, className: 'lib-confirm' };
  if (asked.what === 'rename')
    return (
      <ConfirmDialog
        {...common}
        title={`Renommer :${asked.it.name}: en :${asked.to}: ?`}
        confirm="Renommer pour tout le salon"
        tone="primary"
      >
        {theirs}Le renommer pour tout le salon ? Les anciens messages le montreront sous son nouveau nom, et le chat
        l’annoncera.
      </ConfirmDialog>
    );
  if (asked.tab === 'emoji')
    return (
      <ConfirmDialog {...common} title={`Supprimer l’emoji :${asked.it.name}: ?`} confirm={`Supprimer${room}`}>
        {theirs}
        {theirs && 'Le supprimer pour tout le salon ? '}Dans les anciens messages, il redeviendra le texte :
        {asked.it.name}:.
      </ConfirmDialog>
    );
  return (
    <ConfirmDialog {...common} title="Supprimer ce sticker ?" confirm={`Supprimer${room}`}>
      {theirs}
      {theirs && 'Le supprimer pour tout le salon ? '}Il disparaîtra des stickers du salon et des anciens messages, où «
      Sticker plus disponible » le remplacera.
    </ConfirmDialog>
  );
}
