// @vitest-environment happy-dom
// RichText and CustomEmoji: no HTML in a player's text, links, custom emoji, shortcodes, mentions.
import { render } from '@testing-library/react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { CustomEmoji, RichText } from '..';
import { outline, outlineAll, outlineHtml } from '../../testing/outline';

const custom = [
  { name: 'pepe', url: 'https://cdn.test/pepe.png', by: '' },
  { name: 'ok_2', url: 'https://cdn.test/ok.png', by: '' },
];

test('CustomEmoji: named, its alt and title say it; unnamed, decoration', () => {
  const { container } = render(
    <>
      <CustomEmoji url="/e.png" name="kit" />
      <CustomEmoji url="/e.png" />
    </>,
  );
  const [named, bare] = Array.from(container.querySelectorAll('img'));
  expect([named!.className, named!.alt, named!.title, named!.getAttribute('draggable')]).toEqual([
    'emoji-custom',
    ':kit:',
    ':kit:',
    'false',
  ]);
  expect([bare!.alt, bare!.hasAttribute('title')]).toEqual(['', false]);
});

test('RichText: no HTML, a link, a custom emoji, a shortcode', () => {
  const out = html(
    <RichText
      text="<b>x</b> exemple.org :kit: :rire:"
      custom={[{ name: 'kit', url: 'k.png' }]}
      codes={c => (c === 'rire' ? '😂' : undefined)}
    />,
  );
  expect(out).toContain('&lt;b&gt;x&lt;/b&gt;');
  expect(out).toMatch(/<a class="msg-link" href="https:\/\/exemple\.org"[^>]*target="_blank"/);
  expect(out).toContain('<img class="emoji-custom" src="k.png" alt=":kit:" title=":kit:"');
  expect(out).toContain('😂');
});

describe('RichText: the same DOM as the HTML it replaced', () => {
  // the elements, attributes and text the old helpers (links, emoji) wrote, read as the DOM reads them
  const link = (href: string, text = href) =>
    `<a class="msg-link" href="${href}" target="_blank" rel="noopener noreferrer nofollow" title="${href}">${text}</a>`;
  const img = (name: string, url: string) =>
    `<img class="emoji-custom" src="${url}" alt=":${name}:" title=":${name}:" draggable="false">`;
  const pepe = img('pepe', 'https://cdn.test/pepe.png');
  test.each([
    ['salut <b>toi</b> & "vous" \'eux\'', '<p>salut &#60;b&#62;toi&#60;/b&#62; &#38; &#34;vous&#34; &#39;eux&#39;</p>'],
    [
      'regarde youtube.com/watch?v=aqz-KE-bpKQ :pepe: !',
      `<p>regarde ${link('https://youtube.com/watch?v=aqz-KE-bpKQ', 'youtube.com/watch?v=aqz-KE-bpKQ')} ${pepe} !</p>`,
    ],
    [
      ':pepe::ok_2: et (voir example.org/a_(b)) :nope:',
      `<p>${pepe}${img('ok_2', 'https://cdn.test/ok.png')} et (voir ${link('https://example.org/a_(b)', 'example.org/a_(b)')}) :nope:</p>`,
    ],
    [
      'https://x.com/:pepe:/ et fr.wikipedia.org/wiki/Tarot.',
      `<p>${link('https://x.com/:pepe:/')} et ${link('https://fr.wikipedia.org/wiki/Tarot', 'fr.wikipedia.org/wiki/Tarot')}.</p>`,
    ],
  ])('same DOM as the old HTML: %s', (text, old) => {
    expect(
      outline(
        <p>
          <RichText text={text} custom={custom} />
        </p>,
      ),
    ).toEqual(outlineHtml(old)[0]);
  });

  test('player text is never HTML', () => {
    expect(
      outline(
        <p>
          <RichText text="<img src=x onerror=alert(1)>" custom={custom} />
        </p>,
      ),
    ).toEqual({ tag: 'p', children: ['<img src=x onerror=alert(1)>'] });
  });
});

describe('RichText: mentions', () => {
  test('rendered: « @name » in its colour, mine and gone marked, never HTML', () => {
    const out = html(
      <RichText
        text="@a <b> @b"
        mentions={[
          { at: 0, len: 2, name: '<i>Léa</i>', hue: 200, me: true },
          { at: 7, len: 2, name: 'Zoé', hue: null },
        ]}
      />,
    );
    expect(out).toMatch(
      /^<span class="msg-mention is-me" style="--mention-color:[^"]+">@&lt;i&gt;Léa&lt;\/i&gt;<\/span>/,
    );
    expect(out).toContain(' &lt;b&gt; <span class="msg-mention is-gone">@Zoé</span>');
  });
  test('« @everyone » and « @activity »: special, no player colour, mine when they include me, plain in a quote', () => {
    const marks = [
      { at: 0, len: 9, name: 'everyone', hue: null, me: true, special: true },
      { at: 10, len: 9, name: 'activity', hue: null, special: true },
    ];
    expect(outlineAll(<RichText text="@everyone @activity" mentions={marks} />)).toEqual([
      { tag: 'span', classes: ['is-me', 'is-special', 'msg-mention'], children: ['@everyone'] },
      ' ',
      { tag: 'span', classes: ['is-special', 'msg-mention'], children: ['@activity'] },
    ]);
    expect(outlineAll(<RichText text="@everyone !" mentions={marks.slice(0, 1)} plainMentions />)).toEqual([
      '@everyone !',
    ]);
  });
});
