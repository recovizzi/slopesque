// The chat's pieces render the markup of the HTML views they replaced (classes, attributes, text): the look and the
// e2e selectors depend on it. Differences, on purpose: React's way of writing attributes (`allowFullScreen=""`, a
// quoted `url("…")`), and the video's thumbnail without `data-action` / `data-msg` (its click is a React handler).
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import type { Quote } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { Icon } from '../../../design';
import { SuggestionList, type Suggestions } from '../../pickers/Suggestions';
import { quoteParts } from '../model';
import { LinkPreview } from './LinkPreview';
import { MediaBox } from './MediaBox';
import { Reactions } from './Reactions';
import { QuoteText, ReplyRef } from './Reply';
import { member } from '../../../testing/room';

const html = (e: ReactElement) => renderToStaticMarkup(e).replace(/<link rel="preload"[^>]*>/g, '');
const icon = (name: 'link' | 'play' | 'star' | 'imageOff' | 'replied') => html(<Icon name={name} />);
const none = () => {};
const custom = [{ name: 'pepe', url: 'https://cdn.test/pepe.png', by: '' }];
const pepe =
  '<img class="emoji-custom" src="https://cdn.test/pepe.png" alt=":pepe:" title=":pepe:" draggable="false"/>';

describe('LinkPreview', () => {
  const card = {
    kind: 'card' as const,
    url: 'https://fr.wikipedia.org/wiki/Tarot',
    site: 'Wikipédia',
    title: 'Tarot — Wikipédia',
    text: 'Le tarot <b>est</b> un jeu',
    image: 'https://i.test/t.png',
    youtube: null,
  };
  const head = (site: string, url: string, title: string) =>
    `<span class="lp-site">${icon('link')}${site}</span>` +
    `<a class="lp-title" href="${url}" target="_blank" rel="noopener noreferrer nofollow">${title}</a>`;

  test('a card: its site, title, description (as text) and picture', () => {
    expect(html(<LinkPreview p={card} playing={false} onPlay={none} onStop={none} onLink={none} onOpen={none} />)).toBe(
      `<div class="link-preview is-card has-image"><div class="lp-text">${head('Wikipédia', card.url, card.title)}` +
        '<p class="lp-desc">Le tarot &lt;b&gt;est&lt;/b&gt; un jeu</p></div>' +
        '<button type="button" class="lp-open" aria-label="Ouvrir l&#x27;image de l&#x27;aperçu en grand">' +
        '<img class="lp-image" src="https://i.test/t.png" alt="" loading="lazy" draggable="false"/></button></div>',
    );
    expect(
      html(
        <LinkPreview
          p={{ ...card, image: null, text: null }}
          playing={false}
          onPlay={none}
          onStop={none}
          onLink={none}
          onOpen={none}
        />,
      ),
    ).toBe(
      `<div class="link-preview is-card"><div class="lp-text">${head('Wikipédia', card.url, card.title)}</div></div>`,
    );
  });

  test("a video: its thumbnail and play button, then the place of the chat's player and « Fermer la vidéo »", () => {
    const video = {
      kind: 'video' as const,
      url: 'https://youtu.be/x',
      site: 'YouTube',
      title: 'Big "Buck"',
      text: null,
      image: 'https://i.ytimg.com/vi/x/hq.jpg',
      youtube: 'dQw4w9WgXcQ',
    };
    const title = `<a class="lp-title" href="${video.url}" target="_blank" rel="noopener noreferrer nofollow">Big &quot;Buck&quot;</a>`;
    const site = `<span class="lp-site">${icon('link')}YouTube</span>`;
    expect(
      html(<LinkPreview p={video} playing={false} onPlay={none} onStop={none} onLink={none} onOpen={none} />),
    ).toBe(
      `<div class="link-preview is-video"><span class="lp-bar">${site}</span>${title}` +
        '<button type="button" class="lp-thumb" style="--img:url(&quot;https://i.ytimg.com/vi/x/hq.jpg&quot;)" ' +
        'title="Lire la vidéo ici" aria-label="Lire la vidéo Big &quot;Buck&quot;">' +
        `<span class="lp-play">${icon('play')}</span></button></div>`,
    );
    const playing = html(<LinkPreview p={video} playing onPlay={none} onStop={none} onLink={none} onOpen={none} />);
    expect(playing).toMatch(/^<div class="link-preview is-video"><span class="lp-bar"><span class="lp-site">/);
    expect(playing).toContain('aria-label="Fermer la vidéo"');
    // the place only: the frame is the chat's one player (features/chat/video), moved in while the message is shown
    expect(playing).toMatch(/<div class="lp-player"><\/div><\/div>$/);
    expect(playing).not.toContain('<iframe');
  });
});

describe('MediaBox', () => {
  test('gone: what it was and why', () => {
    expect(
      html(
        <MediaBox
          m={{
            kind: 'sticker',
            src: null,
            full: null,
            animated: false,
            frameCount: 1,
            w: 0,
            h: 0,
            gif: null,
            removed: false,
          }}
          favorite={false}
          onStar={none}
          onOpen={none}
        />,
      ),
    ).toBe(
      `<span class="msg-expired">${icon('imageOff')}<span>Sticker plus disponible` +
        '<small>Il a été retiré de la bibliothèque du salon.</small></span></span>',
    );
  });

  test('a GIF: its size known before it loads, its badge, the star of my favourites', () => {
    const gif = {
      id: 'g',
      provider: 'KLIPY',
      url: 'https://g.test/g.gif',
      w: 160,
      h: 120,
      title: 'lapin',
      original: null,
    };
    expect(
      html(
        <MediaBox
          m={{
            kind: 'gif',
            src: gif.url,
            full: null,
            animated: true,
            frameCount: 1,
            w: 160,
            h: 120,
            gif,
            removed: false,
          }}
          favorite
          onStar={none}
          onOpen={none}
        />,
      ),
    ).toBe(
      '<span class="msg-gif-box" style="--w:160;--h:120"><button type="button" class="msg-open" ' +
        'aria-label="Ouvrir le GIF en grand"><img class="msg-gif" src="https://g.test/g.gif" width="160" ' +
        'height="120" style="--w:160;--h:120" alt="GIF" loading="lazy" draggable="false"/></button><span class="gif-badge" ' +
        'aria-hidden="true">GIF</span><button type="button" class="gif-fav msg-gif-fav on" ' +
        `title="Retirer de mes GIF favoris" aria-pressed="true">${icon('star')}</button></span>`,
    );
  });
});

describe('replies and reactions', () => {
  test('a quote: a picture said, the text with its emoji, never a link', () => {
    expect(
      html(<QuoteText parts={quoteParts({ kind: 'media', text: 'vue :pepe:', expired: true })} custom={custom} />),
    ).toBe(`📷 <i>Image expirée</i> · vue ${pepe}`);
    expect(html(<QuoteText parts={quoteParts({ kind: 'text', text: 'example.com' })} custom={custom} />)).toBe(
      'example.com',
    );
  });

  test('a quote past 30 days: « supprimé », not a button', () => {
    const q: Quote = {
      id: 3,
      from: null,
      text: '',
      kind: 'text',
      gone: true,
      expired: false,
      removed: false,
      mentions: [],
    };
    expect(html(<ReplyRef q={q} members={new Map()} me="" custom={[]} onJump={none} onHover={none} />)).toBe(
      `<span class="reply-ref is-gone">${icon('replied')}<span class="reply-quote">` +
        '<i>Message de plus de 30 jours, supprimé</i></span></span>',
    );
  });

  test('a reaction: its emoji (a custom one as its picture), its count, who', () => {
    const members = new Map([['u2', member({ name: 'Hugo' })]]);
    expect(
      html(
        <Reactions reactions={{ ':pepe:': ['u1', 'u2'] }} members={members} me="u1" custom={custom} onReact={none} />,
      ),
    ).toBe(
      '<div class="reactions"><button type="button" class="reaction mine" data-names="Toi, Hugo" aria-pressed="true" ' +
        `aria-label=":pepe: : 2 réactions"><span>${pepe}</span><b>2</b></button></div>`,
    );
  });
});

describe('suggestions', () => {
  const list = (items: Suggestions['shown']): Suggestions => ({
    shown: items,
    isOpen: !!items,
    current: undefined,
    show: none,
    hide: none,
    move: none,
  });
  test('closed: an empty hidden list', () => {
    expect(html(<SuggestionList list={list(null)} onChoose={none} />)).toBe(
      '<ul class="suggest-list emoji-suggest" role="listbox" hidden=""></ul>',
    );
  });

  test('a command, an argument, an emoji, the chosen one marked', () => {
    const items = [
      { code: 'hote', cmd: "devenir l'hôte" },
      { code: 'Hugo', cmd: 'joueur', arg: true },
      { code: 'rire', emoji: '😂' },
    ];
    expect(html(<SuggestionList list={list({ items, index: 2, style: {} })} onChoose={none} />)).toBe(
      '<ul class="suggest-list emoji-suggest" role="listbox">' +
        '<li role="option" class="" aria-selected="false"><span class="sg-code">/hote</span>' +
        '<span class="sg-hint">devenir l&#x27;hôte</span></li>' +
        '<li role="option" class="" aria-selected="false"><span class="sg-code">Hugo</span><span class="sg-hint">joueur</span></li>' +
        '<li role="option" class="on" aria-selected="true"><span class="sg-emoji">😂</span><span class="sg-code">:rire:</span></li></ul>',
    );
  });
});

describe('mention suggestions', () => {
  test('a member: his picture (or letter) and « @name » in his colour', () => {
    const items = [{ code: 'Hugo', who: { id: 'h', hue: 30, photo: null } }];
    const shown: Suggestions = {
      shown: { items, index: 0, style: {} },
      isOpen: true,
      current: undefined,
      show: none,
      hide: none,
      move: none,
    };
    const out = html(<SuggestionList list={shown} onChoose={none} />);
    expect(out).toContain(
      '<li role="option" class="on" aria-selected="true"><span class="sg-emoji"><span class="avatar',
    );
    expect(out).toMatch(/<span class="sg-code">@<b style="color:[^"]+">Hugo<\/b><\/span><\/li>/);
  });
});
