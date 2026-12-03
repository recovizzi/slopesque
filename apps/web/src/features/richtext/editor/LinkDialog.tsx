// The link window (openspec: add-richtext-app, « Liens »): Ctrl+K or the toolbar's « Lien ». « Adresse du lien »: the
// link at the caret, or none; an address without its protocol takes https; only http and https are kept (else a word
// says it); emptied, the link goes. Without a selection, the address itself is written, linked.
import type { Editor } from '@tiptap/core';
import { useState } from 'react';
import { linkAllowed } from '@slopesque/shared';
import { Button, Field, Modal, ModalButtons, TextInput } from '../../../design';

export const withProtocol = (s: string) => (/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);

export function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [href, setHref] = useState(() => String(editor.getAttributes('link').href ?? ''));
  const [error, setError] = useState('');
  function save() {
    const v = href.trim();
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!v) {
      chain.unsetLink().run();
      return onClose();
    }
    const url = withProtocol(v);
    if (!linkAllowed(url)) return setError('Seules les adresses http et https sont permises.');
    if (editor.state.selection.empty && !editor.isActive('link'))
      chain.insertContent({ type: 'text', text: v, marks: [{ type: 'link', attrs: { href: url } }] }).run();
    else chain.setLink({ href: url }).run();
    onClose();
  }
  return (
    <Modal
      title="Adresse du lien"
      size="sm"
      as="form"
      onClose={onClose}
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <Field label="Adresse" error={error || undefined} help="Vide : le lien est retiré.">
        <TextInput
          autoFocus
          value={href}
          placeholder="https://…"
          inputMode="url"
          onChange={e => {
            setHref(e.target.value);
            setError('');
          }}
        />
      </Field>
      <ModalButtons>
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button type="submit">Valider</Button>
      </ModalButtons>
    </Modal>
  );
}
