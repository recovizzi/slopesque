// ?kit: InlineEdit — a plain field kept when it is left (Entrée, or leaving it; spaces trimmed), and a name renamed
// in place (a click on it, Escape gives it back); each saying the name kept.
import { useState } from 'react';
import { Field, InlineEdit, Pressable } from '../../../design';
import { KitItem } from '../parts';

export const title = 'InlineEdit';
export const order = 47;

function InPlace() {
  const [name, setName] = useState('Le grand voyage');
  const [editing, setEditing] = useState(false);
  return (
    <KitItem label={`en place : ${name}`}>
      {editing ? (
        <InlineEdit
          aria-label="Titre du livre"
          value={name}
          maxLength={120}
          autoFocus
          onCommit={setName}
          onEnd={() => setEditing(false)}
        />
      ) : (
        <Pressable bare title="Renommer" onClick={() => setEditing(true)}>
          {name}
        </Pressable>
      )}
    </KitItem>
  );
}

export default function InlineEdits() {
  const [author, setAuthor] = useState('Léa');
  return (
    <div className="kit-row kit-top">
      <KitItem label={`un champ : ${author}`}>
        <Field label="Auteur">
          <InlineEdit value={author} maxLength={120} onCommit={setAuthor} />
        </Field>
      </KitItem>
      <InPlace />
    </div>
  );
}
