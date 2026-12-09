// What the chat's parts share about its field (openspec: chat-activity, add-message-edit): the message answered, my
// message being edited (its new text, its picture taken off), the window a command opened, and the field itself. Held
// by Chat (`ChatComposerProvider`: one per chat mounted, as long as it), read by the Composer, its hooks and
// ChatModals (`useChatComposer`). Answering and editing exclude each other: each one started ends the other.
import { createContext, use, useMemo, useReducer, useRef, type ReactNode, type RefObject } from 'react';
import type { MessageView } from '@slopesque/shared';
import type { RichInputHandle } from '../../../design';
import type { CommandWindow } from '../commands';

/** A window opened by a command (/activity, /credit-social), or none. */
export type ChatModal = CommandWindow | null;
/** My message being edited: its id, its text in the field (the draft set aside meanwhile), and whether its picture is
 *  taken off when it is sent. */
export interface Editing {
  id: number;
  text: string;
  removeMedia?: boolean;
}

export interface ComposerState {
  replyTo: MessageView | null;
  edit: Editing | null;
  window: ChatModal;
}
export type ComposerAction =
  | { type: 'reply'; m: MessageView }
  | { type: 'edit'; m: MessageView }
  | { type: 'rewrite'; text: string }
  | { type: 'take-off'; removed: boolean }
  | { type: 'cancel' }
  | { type: 'answered' }
  | { type: 'window'; window: ChatModal };

export const IDLE: ComposerState = { replyTo: null, edit: null, window: null };

export function composerReducer(s: ComposerState, a: ComposerAction): ComposerState {
  switch (a.type) {
    case 'reply':
      return { ...s, edit: null, replyTo: a.m };
    case 'edit':
      return { ...s, replyTo: null, edit: { id: a.m.id, text: a.m.text } };
    case 'rewrite':
      return s.edit ? { ...s, edit: { ...s.edit, text: a.text } } : s;
    case 'take-off':
      return s.edit ? { ...s, edit: { ...s.edit, removeMedia: a.removed } } : s;
    case 'cancel': // the edit, else the reply (never both)
      return s.edit ? { ...s, edit: null } : { ...s, replyTo: null };
    case 'answered':
      return { ...s, replyTo: null };
    case 'window':
      return { ...s, window: a.window };
  }
}

export interface ChatComposer extends ComposerState {
  /** The chat's field. */
  inputRef: RefObject<RichInputHandle | null>;
  /** Answers `m` (no longer an edit): the field focused — at once, and a frame later if it could not take the focus
   *  yet (a reply asked from a document's reader, the chat being shown). */
  reply(m: MessageView): void;
  /** Edits my message `m` (no longer a reply): the field holds its text once drawn, focused, the caret at its end. */
  startEdit(m: MessageView): void;
  /** The edit's new text, as typed. */
  rewrite(text: string): void;
  /** The edited message's picture taken off (true) or put back. */
  takeOff(removed: boolean): void;
  /** No longer an edit, else no longer a reply. */
  cancel(): void;
  /** The message sent: no longer a reply. */
  answered(): void;
  openWindow(window: ChatModal): void;
}

const ComposerContext = createContext<ChatComposer | null>(null);

export function ChatComposerProvider({ children }: { children: ReactNode }) {
  const inputRef = useRef<RichInputHandle>(null);
  const [state, dispatch] = useReducer(composerReducer, IDLE);
  const value = useMemo<ChatComposer>(() => {
    const focus = () => inputRef.current?.focus();
    const focused = () => {
      const el = inputRef.current?.element;
      return !!el && el.ownerDocument.activeElement === el;
    };
    return {
      ...state,
      inputRef,
      reply: m => {
        dispatch({ type: 'reply', m });
        focus();
        requestAnimationFrame(() => {
          if (!focused()) focus();
        });
      },
      startEdit: m => {
        dispatch({ type: 'edit', m });
        requestAnimationFrame(() => {
          const input = inputRef.current;
          input?.focus();
          input?.setSelectionRange(m.text.length, m.text.length);
        });
      },
      rewrite: text => dispatch({ type: 'rewrite', text }),
      takeOff: removed => dispatch({ type: 'take-off', removed }),
      cancel: () => dispatch({ type: 'cancel' }),
      answered: () => dispatch({ type: 'answered' }),
      openWindow: window => dispatch({ type: 'window', window }),
    };
  }, [state]);
  return <ComposerContext value={value}>{children}</ComposerContext>;
}

/** The chat's field as its parts share it (inside a ChatComposerProvider: Chat). */
export function useChatComposer(): ChatComposer {
  const composer = use(ComposerContext);
  if (!composer) throw new Error('useChatComposer outside a ChatComposerProvider');
  return composer;
}
