// The registry of the chat's kinds of line: a kind's own line, or a player's message with its kind's content in the
// bubble; its quote's word, its edit elsewhere; a kind nobody declares, a player's message or a line of the room.
import { describe, expect, test, vi } from 'vitest';
import { editElsewhere, isPlayerLine, ownBody, ownLine, quoteWord, registerChatLine, type LineContext } from './lines';
import { message, vote } from '../../../testing/room';

const c: LineContext = { members: new Map(), me: 'lea', custom: [] };
const edit = vi.fn();
registerChatLine('vote', { line: m => (m.data.vote.result ? null : { className: 'vote is-open', content: 'Vote' }) });
registerChatLine('doc', { body: { className: 'has-doc', render: () => 'Card' }, quote: 'Texte riche', edit });

describe('a kind declared', () => {
  const running = message({ kind: 'vote', data: { vote: vote() } });
  test('its own line: not a player’s message, its classes and what it holds', () => {
    expect(isPlayerLine(running)).toBe(false);
    expect(ownLine(running, c)).toEqual({ className: 'vote is-open', content: 'Vote' });
  });
  test('its line lacking what it shows: none (the chat draws a line of the room), still not a player’s message', () => {
    const over = message({ kind: 'vote', data: { vote: vote({ result: 'yes' }) } });
    expect(ownLine(over, c)).toBeNull();
    expect(isPlayerLine(over)).toBe(false);
  });
  test('a player’s message with its own content: the bubble’s, the quote’s word, its edit elsewhere', () => {
    const doc = message({
      kind: 'doc',
      data: { doc: { v: 1, title: 'T', content: [] }, pictures: {}, mentions: [], participants: [] },
    });
    expect(isPlayerLine(doc)).toBe(true);
    expect(ownLine(doc, c)).toBeNull();
    expect(ownBody(doc)?.className).toBe('has-doc');
    expect(quoteWord('doc')).toBe('Texte riche');
    editElsewhere(doc)?.(doc);
    expect(edit).toHaveBeenCalledWith(doc);
  });
});

describe('a kind nobody declares', () => {
  test('a player’s message when a player sent it, a line of the room when the room did or it is one', () => {
    expect(isPlayerLine(message({ text: 'salut' }))).toBe(true);
    expect(isPlayerLine(message({ from: null, text: 'Léa est arrivée' }))).toBe(false);
    expect(isPlayerLine(message({ kind: 'system', text: 'Le serveur a redémarré' }))).toBe(false);
    expect(ownLine(message({ kind: 'system' }), c)).toBeNull();
  });
  test('its text alone: no word for its quote, no content of its own, edited in the chat’s field', () => {
    const m = message({ kind: 'media' });
    expect(quoteWord('media')).toBeNull();
    expect(ownBody(m)).toBeNull();
    expect(editElsewhere(m)).toBeNull();
  });
});
