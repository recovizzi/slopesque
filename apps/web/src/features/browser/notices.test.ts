// The Navigateur's floating cards (openspec: add-browser-app, decisions 3 and 12): the tracking's card once a site is
// open and the tracking refused or impossible, « Fermer » kept until a blocked Partager calls it back; the card of the
// access to every site once due, until « Fermer »; « Partager » blocked with its reason.
import { describe, expect, test } from 'vitest';
import { NO_TRACKING, noticeCards, shareBlocked, type NoticeState } from './notices';

const none: NoticeState = {
  track: 'off',
  sites: 'off',
  framed: true,
  asked: true,
  hidden: false,
  recalled: false,
  offered: false,
  sitesHidden: false,
};

describe('the tracking’s card', () => {
  test('a site open, the tracking refused once asked, or impossible here', () => {
    expect(noticeCards(none).tracking).toBe(true);
    expect(noticeCards({ ...none, asked: false }).tracking).toBe(false); // not asked yet
    expect(noticeCards({ ...none, asked: false, track: 'none' }).tracking).toBe(true);
    expect(noticeCards({ ...none, framed: false }).tracking).toBe(false); // the default background
    expect(noticeCards({ ...none, track: 'on' }).tracking).toBe(false);
  });
  test('« Fermer » kept, until a blocked Partager calls it back (even before a site)', () => {
    expect(noticeCards({ ...none, hidden: true }).tracking).toBe(false);
    expect(noticeCards({ ...none, hidden: true, recalled: true }).tracking).toBe(true);
    expect(noticeCards({ ...none, framed: false, recalled: true }).tracking).toBe(true);
    expect(noticeCards({ ...none, track: 'on', recalled: true }).tracking).toBe(false);
  });
});

test('the card of the access to every site: due, off, not closed', () => {
  expect(noticeCards(none).sites).toBe(false);
  expect(noticeCards({ ...none, offered: true }).sites).toBe(true);
  expect(noticeCards({ ...none, offered: true, sitesHidden: true }).sites).toBe(false);
  expect(noticeCards({ ...none, offered: true, sites: 'on' }).sites).toBe(false);
  expect(noticeCards({ ...none, offered: true, sites: 'none' }).sites).toBe(false);
});

test('« Partager » blocked with its reason', () => {
  expect(shareBlocked('off', true, 'https://a.fr/', false)).toBe(NO_TRACKING);
  expect(shareBlocked('none', true, 'https://a.fr/', false)).toBe(NO_TRACKING);
  expect(shareBlocked('on', false, 'https://a.fr/', false)).toBe('Rejoins un salon pour partager une adresse.');
  expect(shareBlocked('on', true, 'https://a.fr/', false)).toBeNull();
});
