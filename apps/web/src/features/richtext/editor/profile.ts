// What a host's mounting of the document editor allows and says (openspec add-proposals-app, design decision 1;
// add-book-app, « Éditeur réutilisable par profil »): the document's dialect (the chat's, or a book's page), the parts
// offered (mentions, room emoji, GIF, stickers, tables, checklists, code, links, the « Police » menu, a book's styles,
// Annuler / Rétablir, « Modifier dans Dessin »), the media usage of the pictures uploaded, the special mentions
// (« @everyone », « @activity ») offered or not; and for the page (DocEditor) the title optional or required, the words
// of its main action, its preview and its edit banner. Texte riche mounts it with TEXT_PROFILE; another host gives its
// own profile, never a flag in the editor.
import type { UploadUsage } from '../../../app/upload';

/** The document's dialect: the chat's (RichDoc), or a book's page (BookDoc), which the server never sees. */
export type DocDialect = 'chat' | 'book';

/** The parts of the editor a host offers. A part its dialect cannot hold (a table in a book, a book's style in the
 *  chat) is never offered, whatever its profile says. */
export interface DocParts {
  /** « @ »: the members (and the special mentions, by `mentions.specials`). */
  mentions: boolean;
  /** The room's emoji (« : », and in « Insérer »). */
  emoji: boolean;
  gifs: boolean;
  stickers: boolean;
  tables: boolean;
  /** The checklists. */
  tasks: boolean;
  /** The code and the code block. */
  code: boolean;
  links: boolean;
  /** The « Police » menu: a bundled font (a book's own too, in a book). */
  fonts: boolean;
  /** A book's styles: colour, highlight, size, line spacing, justified. */
  styles: boolean;
  /** Annuler / Rétablir in the bar and in « Plus d'outils » (the shortcuts stay: the host may drive them). */
  history: boolean;
  /** « Modifier dans Dessin » on an image. */
  drawEdit: boolean;
}

/** Everything the chat's document holds, as Texte riche and Propositions offer it (no font: Texte riche adds it). */
export const CHAT_PARTS: DocParts = {
  mentions: true,
  emoji: true,
  gifs: true,
  stickers: true,
  tables: true,
  tasks: true,
  code: true,
  links: true,
  fonts: false,
  styles: false,
  history: true,
  drawEdit: true,
};

/** What a dialect is: the parts a profile may not offer in it, whether its text counts against the chat's limit (a
 *  message's size), and how its text is styled (`book`: a book's styles, its fonts among them; `fonts`: the « Police »
 *  mark alone, when the profile offers it). */
interface DialectRule {
  cannot: Partial<Record<keyof DocParts, false>>;
  limited: boolean;
  marks: 'fonts' | 'book';
}

export const DIALECTS: Record<DocDialect, DialectRule> = {
  chat: { cannot: { styles: false }, limited: true, marks: 'fonts' },
  book: {
    cannot: {
      mentions: false,
      emoji: false,
      gifs: false,
      stickers: false,
      tables: false,
      tasks: false,
      code: false,
      links: false,
      drawEdit: false,
    },
    limited: false,
    marks: 'book',
  },
};

/** The parts a profile really offers: its own, less what its dialect cannot hold. */
export const partsOf = (p: Pick<DocProfile, 'dialect' | 'parts'>): DocParts => ({
  ...p.parts,
  ...DIALECTS[p.dialect].cannot,
});

/** A book's page (add-book-app, F-072, F-072b): everything its dialect holds — its styles and fonts, nothing of the
 *  room —, no Annuler / Rétablir of its own (its host's buttons drive the box's history, F-071e). */
export const BOOK_PARTS: DocParts = partsOf({
  dialect: 'book',
  parts: { ...CHAT_PARTS, fonts: true, styles: true, history: false },
});

/** What any mounting of the editor says: its dialect, its parts, where its pictures go. */
export interface DocProfile<K extends DocDialect = DocDialect> {
  dialect: K;
  parts: DocParts;
  /** The media usage of the pictures uploaded into the document (the server's format, bucket and life); null: the
   *  host's room keeps them itself (a book's pictures, on the device). */
  upload: UploadUsage | null;
  /** `specials`: « @everyone » and « @activity » offered before the members. */
  mentions: { specials: boolean };
}

/** The words of the banner shown while something sent is edited (EditBanner). */
export interface DocEditWords {
  /** « Modifier le document envoyé ». */
  title: string;
  /** Before its time: « envoyé à » (14:02). */
  sentAt: string;
  /** What the room sees once saved: « tout le salon verra « modifié » ». */
  seen: string;
  /** It is in another room: « il est dans un autre salon : reviens-y pour l’enregistrer ». */
  elsewhere: string;
  /** « Annuler » once something changed asks first, saying what stays: « Le document envoyé reste tel quel ; ton
   *  brouillon revient. ». */
  keep: string;
}

export interface DocEditorWords {
  /** The main action: « Envoyer dans le chat ». */
  action: string;
  /** The main action while something sent is edited: « Enregistrer ». */
  actionEditing: string;
  /** The preview's own action, its button when none is edited: « Envoyer dans le chat », « Publier la proposition ». */
  previewAction: string;
  /** The preview's head, after its badge: « Tel que le salon le lira · rien n’est encore envoyé ». */
  preview: string;
  /** Why the main action waits while a required title is empty (unused when the title is optional). */
  titleMissing: string;
  edit: DocEditWords;
}

/** The page's profile (DocEditor: a chat's document, its title, its main action). */
export interface DocEditorProfile extends DocProfile<'chat'> {
  /** « Titre (facultatif) », or « Titre (obligatoire) »: the main action greyed until one is written. */
  title: 'optional' | 'required';
  words: DocEditorWords;
}

/** The title field's label, by the profile's rule. */
export const TITLE_LABEL: Record<DocEditorProfile['title'], string> = {
  optional: 'Titre (facultatif)',
  required: 'Titre (obligatoire)',
};

/** Texte riche (openspec add-richtext-app): an optional title, the chat's pictures, the special mentions, « Envoyer
 *  dans le chat », and the bundled fonts (add-book-app, T-161b). */
export const TEXT_PROFILE: DocEditorProfile = {
  dialect: 'chat',
  parts: { ...CHAT_PARTS, fonts: true },
  title: 'optional',
  upload: 'chat',
  mentions: { specials: true },
  words: {
    action: 'Envoyer dans le chat',
    actionEditing: 'Enregistrer',
    previewAction: 'Envoyer dans le chat',
    preview: 'Tel que le salon le lira · rien n’est encore envoyé',
    titleMissing: 'Donne un titre au document.',
    edit: {
      title: 'Modifier le document envoyé',
      sentAt: 'envoyé à',
      seen: 'tout le salon verra « modifié »',
      elsewhere: 'il est dans un autre salon : reviens-y pour l’enregistrer',
      keep: 'Le document envoyé reste tel quel ; ton brouillon revient.',
    },
  },
};
