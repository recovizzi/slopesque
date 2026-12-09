// A document's line in the chat (chat/messages/lines.ts; openspec: add-richtext-app): a player's message whose bubble
// is the document's card; quoted, « Texte riche » and its title; edited in the Texte riche app, not in the field.
import { openDocEdit } from '../../richtext';
import { registerChatLine } from '../messages/lines';
import { DocCard } from './DocCard';

registerChatLine('doc', {
  body: {
    className: 'has-doc',
    render: (m, c) => (
      <DocCard
        m={m}
        members={c.members}
        me={c.me}
        custom={c.custom}
        edited={c.edited}
        onEdit={c.onEdit}
        onLink={c.onLink}
      />
    ),
  },
  quote: 'Texte riche',
  edit: m => void openDocEdit(m),
});
