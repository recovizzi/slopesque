// What a host's mounting of the document editor allows and says (openspec add-proposals-app, design decision 1): the
// title optional or required, the media usage of the pictures uploaded, the special mentions (« @everyone »,
// « @activity ») offered or not, the words of its main action, its preview and its edit banner. Texte riche mounts it
// with TEXT_PROFILE (its behaviour, unchanged); another host gives its own profile, never a flag in the editor.
import type { UploadUsage } from '../../../app/upload';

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

export interface DocEditorProfile {
  /** « Titre (facultatif) », or « Titre (obligatoire) »: the main action greyed until one is written. */
  title: 'optional' | 'required';
  /** The media usage of the pictures uploaded into the document (the server's format, bucket and life). */
  upload: UploadUsage;
  /** `specials`: « @everyone » and « @activity » offered before the members. */
  mentions: { specials: boolean };
  words: DocEditorWords;
}

/** The title field's label, by the profile's rule. */
export const TITLE_LABEL: Record<DocEditorProfile['title'], string> = {
  optional: 'Titre (facultatif)',
  required: 'Titre (obligatoire)',
};

/** Texte riche (openspec add-richtext-app): an optional title, the chat's pictures, the special mentions, « Envoyer
 *  dans le chat ». */
export const TEXT_PROFILE: DocEditorProfile = {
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
