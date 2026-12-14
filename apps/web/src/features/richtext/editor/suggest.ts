// The editor's suggestions (openspec: add-richtext-app, « Mentions et emoji »), the chat's: `@` (« @everyone »,
// « @activity », then the members: a mention node), `:co` (the emoji: a standard one written itself, a room's one as
// its picture). Tiptap's Suggestion plugins find what is typed before the caret; the list is React's (useSuggest.ts,
// the pickers' SuggestionList), told through the bridge; the keys (↑ ↓ Entrée Tab Échap) go to it while it is shown.
import { Extension, type Editor, type Range } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import { Suggestion } from '@tiptap/suggestion';
import type { Suggestion as Item } from '../../../lib/emoji';

export type SuggestChar = '@' | ':';
export interface SuggestOpen {
  char: SuggestChar;
  query: string;
  rect: DOMRect | null;
  choose: (s: Item) => void;
}
/** The React side: what is typed (null: nothing to suggest), and the keys while the list is shown. */
export interface SuggestBridge {
  show(open: SuggestOpen | null): void;
  key(e: KeyboardEvent): boolean;
}

/** What a suggestion taken writes in place of what was typed. */
function applySuggestion(editor: Editor, range: Range, char: SuggestChar, s: Item) {
  const space = { type: 'text', text: ' ' };
  const node =
    char === '@'
      ? [{ type: 'mention', attrs: { id: s.who?.id ?? s.code, label: s.code } }, space]
      : s.url
        ? [{ type: 'emoji', attrs: { name: s.code } }, space]
        : [{ type: 'text', text: s.emoji ?? `:${s.code}:` }];
  editor.chain().focus().insertContentAt(range, node).run();
}

const plugin = (editor: Editor, char: SuggestChar, bridge: { current: SuggestBridge | null }) =>
  Suggestion<Item, Item>({
    editor,
    char,
    pluginKey: new PluginKey(char === '@' ? 'rt-mention' : 'rt-emoji'),
    allowSpaces: char === '@',
    minQueryLength: char === ':' ? 2 : 0,
    items: () => [],
    command: ({ editor: e, range, props }) => applySuggestion(e, range, char, props),
    allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
    render: () => {
      const show = (p: { query: string; clientRect?: (() => DOMRect | null) | null; command: (s: Item) => void }) =>
        bridge.current?.show(
          // `:` alone, or one letter after it, isn't an emoji's start yet (Tiptap still starts the suggestion)
          char === ':' && p.query.length < 2
            ? null
            : { char, query: p.query, rect: p.clientRect?.() ?? null, choose: p.command },
        );
      return {
        onStart: show,
        onUpdate: show,
        onExit: () => bridge.current?.show(null),
        onKeyDown: ({ event }) => bridge.current?.key(event) ?? false,
      };
    },
  });

/** The suggestions of `chars` (both by default), told to `bridge`. */
export const SuggestExtension = (bridge: { current: SuggestBridge | null }, chars: SuggestChar[] = ['@', ':']) =>
  Extension.create({
    name: 'rtSuggest',
    addProseMirrorPlugins() {
      return chars.map(c => plugin(this.editor, c, bridge));
    },
  });
