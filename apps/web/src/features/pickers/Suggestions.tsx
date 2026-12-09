// The suggestions above the chat's field, while typing `:co` (emoji), `/` (the commands), a command's arguments or
// `@` (« @everyone » and « @activity » with their meaning, then the members to mention: their picture and name in
// their colour):
// ↑ ↓ to choose, Entrée or Tab to write it, Échap to leave (useDraft.ts), a click to take one (the focus stays in the
// field). Fixed above the field, as wide as it (320 px at most).
import {
  Avatar,
  CustomEmoji,
  Icon,
  SuggestList,
  useSuggestList,
  Who,
  type SuggestListState,
  type SuggestShown,
} from '../../design';
import type { Suggestion } from '../../lib/emoji';

export const useSuggestions = () => useSuggestList<Suggestion>();
export type Suggestions = SuggestListState<Suggestion>;

function Row({ it }: { it: Suggestion }) {
  return (
    <>
      {it.who ? (
        <>
          <span className="sg-emoji">
            <Avatar name={it.code} hue={it.who.hue} photo={it.who.photo} size="xs" />
          </span>
          <span className="sg-code">
            @<Who name={it.code} hue={it.who.hue} />
          </span>
        </>
      ) : it.special !== undefined ? (
        <>
          <span className="sg-emoji">
            <Icon name="users" />
          </span>
          <span className="sg-code">@{it.code}</span>
          <span className="sg-hint">{it.special}</span>
        </>
      ) : it.cmd !== undefined ? (
        <>
          <span className="sg-code">
            {it.arg ? '' : '/'}
            {it.code}
          </span>
          <span className="sg-hint">{it.cmd}</span>
        </>
      ) : (
        <>
          <span className="sg-emoji">{it.url ? <CustomEmoji url={it.url} /> : it.emoji}</span>
          <span className="sg-code">:{it.code}:</span>
        </>
      )}
    </>
  );
}

const keyOf = (it: Suggestion, i: number) => `${i}:${it.code}`;

/** `shown`: the chat's (useSuggestions) or any owner's, as plain data. */
export function SuggestionList(p: { shown: SuggestShown<Suggestion> | null; onChoose: (s: Suggestion) => void }) {
  return (
    <SuggestList
      shown={p.shown}
      onChoose={p.onChoose}
      renderItem={it => <Row it={it} />}
      keyOf={keyOf}
      className="emoji-suggest"
    />
  );
}
