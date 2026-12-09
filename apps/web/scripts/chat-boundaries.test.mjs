import { describe, expect, it } from 'vitest';
import { chatBoundaryProblems } from './chat-boundaries.mjs';

const check = files => chatBoundaryProblems(Object.keys(files), f => files[f]);

describe("the chat's lines' boundary", () => {
  it('accepts the chat itself, the field’s windows, the shell, design/, lib/ and the packages', () => {
    expect(
      check({
        'features/chat/messages/MessageList.tsx': [
          "import { Line } from './Line';",
          "import { react } from '../actions';",
          "import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';",
          "import { useStore } from '../../../app/store';",
          "import { Button } from '../../../design';",
          "import { openVote } from '../../../lib/message-data';",
          "import type { MessageView } from '@slopesque/shared';",
        ].join('\n'),
        'features/chat/model.ts': "import { quoteWord } from './messages/lines';",
      }),
    ).toEqual([]);
  });
  it('accepts a feature declaring its line, the rest of the chat and a test reaching another feature', () => {
    expect(
      check({
        'features/vote/chat-line.tsx': "import { registerChatLine } from '../chat/messages/lines';",
        'features/chat/docs/doc-line.tsx': "import { openDocEdit } from '../../richtext';",
        'features/chat/messages/messages.test.tsx': "import '../../vote/chat-line';",
      }),
    ).toEqual([]);
  });
  it('refuses a feature named by the list or by the chat’s rules', () => {
    const p = check({
      'features/chat/messages/MessageList.tsx': [
        "import { VoteCard } from '../../vote/Vote';",
        "import { ProposalLine } from '../../proposals';",
      ].join('\n'),
      'features/chat/model.ts': "import { docDataOf } from '../richtext/model';",
    });
    expect(p).toHaveLength(3);
    expect(p[0]).toMatch(/^features\/chat\/messages\/MessageList\.tsx:1: imports features\/vote\/Vote:/);
    expect(p[1]).toMatch(/MessageList\.tsx:2: imports features\/proposals:/);
    expect(p[2]).toMatch(/^features\/chat\/model\.ts:1: imports features\/richtext\/model:/);
  });
});
