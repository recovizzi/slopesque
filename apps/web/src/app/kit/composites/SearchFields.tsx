// ?kit: SearchField — empty with its shortcuts (`/` and Ctrl+F, the first shown), with a text (Effacer), and the match without case or accents.
import { useState } from 'react';
import { Note, SearchField } from '../../../design';
import { matchesSearch } from '../../../lib/search';

export const title = 'SearchField';

const NAMES = ['Élodie', 'Le nuage rose', 'Été chaud', 'Zoé'];

export default function SearchFields() {
  const [empty, setEmpty] = useState(''),
    [text, setText] = useState('ELODIE');
  return (
    <div className="kit-row">
      <SearchField shortcut={['/', 'Ctrl+F']} placeholder="Chercher un livre" value={empty} onChange={setEmpty} />
      <div>
        <SearchField value={text} onChange={setText} />
        <Note>{NAMES.filter(n => matchesSearch(n, text)).join(', ') || 'Aucun résultat'}</Note>
      </div>
    </div>
  );
}
