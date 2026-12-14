// The editor's profile for a proposition (openspec: add-proposals-app, « Écrire une proposition »): a required title,
// the pictures of the `proposal` usage, no special mentions (the room's members only), « Publier ».
import { CHAT_PARTS, type DocEditorProfile } from '../richtext/editor';

export const PROPOSAL_PROFILE: DocEditorProfile = {
  dialect: 'chat',
  parts: CHAT_PARTS,
  title: 'required',
  upload: 'proposal',
  mentions: { specials: false },
  words: {
    action: 'Publier',
    actionEditing: 'Enregistrer',
    previewAction: 'Publier la proposition',
    preview: 'Telle que le salon la lira · rien n’est encore publié',
    titleMissing: 'Donne un titre à ta proposition.',
    edit: {
      title: 'Modifier ta proposition',
      sentAt: 'publiée à',
      seen: 'tout le monde verra « modifiée »',
      elsewhere: 'elle est dans un autre salon : reviens-y pour l’enregistrer',
      keep: 'La proposition publiée reste telle quelle ; ton brouillon revient.',
    },
  },
};
