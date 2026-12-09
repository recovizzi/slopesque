// ?kit: SuggestList (the suggestions above a field), shown here in the flow rather than fixed over a field.
import { useEffect, useRef } from 'react';
import { SuggestList, TextInput, useSuggestList } from '../../../design';

export const title = 'SuggestList';
const ITEMS = [{ code: 'rire' }, { code: 'rigoler' }, { code: 'riz' }];

export default function SuggestLists() {
  const field = useRef<HTMLInputElement>(null);
  const list = useSuggestList<{ code: string }>();
  const { show } = list;
  useEffect(() => {
    if (field.current) show(ITEMS, field.current);
  }, [show]);
  return (
    <div className="kit-col">
      <TextInput ref={field} defaultValue=":ri" readOnly aria-label="Champ" />
      <SuggestList shown={list.shown} onChoose={() => undefined} renderItem={it => `:${it.code}:`} />
    </div>
  );
}
