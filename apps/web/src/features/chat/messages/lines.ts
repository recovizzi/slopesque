// The kinds of line of the chat: each feature that puts a line in the chat declares its kind once, in its own module
// (registerChatLine), which the shell loads with the app (app/chat-lines.ts); the chat names none of them
// (scripts/chat-boundaries.mjs). A kind has a line of its own — a card, a line of the room: the classes it gives the
// chat's `<li class="msg">` (Line.tsx) and what that holds —, or is a player's message whose bubble shows the kind's
// content in place of its text (a document's card). A quote of it may say a word before its text; it may be edited
// elsewhere than in the chat's field (a document, in its app). A kind no feature declares is a player's message, or a
// line of the room when the room sent it; a line that lacks what it shows (a newer server's) is a line of the room.
import type { ReactNode } from 'react';
import type { MemberView, MessageKind, MessageOf, MessageView } from '@slopesque/shared';
import type { CustomEmoji } from '../../../lib/emoji';

/** What a line is drawn with: the room's players by id, me, the room's emoji. */
export interface LineContext {
  members: ReadonlyMap<string, MemberView>;
  me: string;
  custom: CustomEmoji[];
}
/** A line of its own: the classes of the chat's `<li class="msg">` (`room`: a line of the room, `.sys`), and what it
 *  holds. */
export interface OwnLine {
  room?: boolean;
  className?: string;
  content: ReactNode;
}
/** What a player's message gives its kind's content: the chat's « (modifié à 14:35) », its edit (mine, still
 *  editable), the menu of a link clicked (LinkMenu), against the link or the button that opens it. */
export interface BodyContext extends LineContext {
  edited: ReactNode;
  onEdit?: () => void;
  onLink: (href: string, link: HTMLElement) => void;
}

/** A kind of line, as its feature declares it. */
export interface ChatLine<K extends MessageKind> {
  /** Its line of its own (null: it lacks what it shows, a line of the room instead). */
  line?(m: MessageOf<K>, c: LineContext): OwnLine | null;
  /** A player's message: the class its line takes, and what its bubble shows in place of its text. */
  body?: { className: string; render(m: MessageOf<K>, c: BodyContext): ReactNode };
  /** A quote of it: this word, then its text (« Texte riche · titre »). */
  quote?: string;
  /** Mine, edited elsewhere than in the chat's field (↑ in the field skips it). */
  edit?(m: MessageOf<K>): void;
}

const kinds = new Map<string, ChatLine<MessageKind>>();

/** A kind the chat shows (its feature registers it once, when its module loads; again: replaced). */
export function registerChatLine<K extends MessageKind>(kind: K, line: ChatLine<K>) {
  kinds.set(kind, line);
}

/** Drawn as a player's message (a bubble, grouped with the ones around it, the group's time under its last): sent by
 *  a player, of a kind without a line of its own. */
export const isPlayerLine = (m: MessageView) => m.from !== null && m.kind !== 'system' && !kinds.get(m.kind)?.line;
/** Its kind's line (null: a player's message, or a line of the room). */
export const ownLine = (m: MessageView, c: LineContext) => kinds.get(m.kind)?.line?.(m, c) ?? null;
/** What a player's message of this kind shows in its bubble (null: its text, its picture). */
export const ownBody = (m: MessageView) => kinds.get(m.kind)?.body ?? null;
/** The word a quote of a message of this kind says before its text (null: its text alone, or its picture's). */
export const quoteWord = (kind: string) => kinds.get(kind)?.quote ?? null;
/** How a message of this kind is edited, when not in the chat's field (null: in the field). */
export const editElsewhere = (m: MessageView) => kinds.get(m.kind)?.edit ?? null;
