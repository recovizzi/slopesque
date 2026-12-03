import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { RichText } from '../design/composites/RichText';
import { customEmojiSpans, parseRich } from './rich-text';

const custom = [
  { name: 'pepe', url: 'https://cdn.test/pepe.png', by: '' },
  { name: 'ok_2', url: 'https://cdn.test/ok.png', by: '' },
];
const codes = (c: string) => (({ rire: '😂', '+1': '👍' }) as Record<string, string>)[c];

describe('parseRich', () => {
  test('plain text: one text segment, HTML kept as text', () => {
    expect(parseRich('<b>salut</b> & <i>toi</i>')).toEqual([{ kind: 'text', text: '<b>salut</b> & <i>toi</i>' }]);
  });

  test('« <b>salut</b> example.com :rire: »: the text as is, a link and the emoji (spec code-architecture)', () => {
    expect(parseRich('<b>salut</b> example.com :rire:', { codes })).toEqual([
      { kind: 'text', text: '<b>salut</b> ' },
      { kind: 'link', text: 'example.com', href: 'https://example.com' },
      { kind: 'text', text: ' ' },
      { kind: 'emoji', text: '😂', code: 'rire' },
    ]);
  });

  test('links: https:// added, end of sentence left out, e-mails and unknown domains stay text', () => {
    expect(parseRich('voir fr.wikipedia.org/wiki/Tarot. et http://x.test/a?b=1, puis a@b.com ou photo.png')).toEqual([
      { kind: 'text', text: 'voir ' },
      { kind: 'link', text: 'fr.wikipedia.org/wiki/Tarot', href: 'https://fr.wikipedia.org/wiki/Tarot' },
      { kind: 'text', text: '. et ' },
      { kind: 'link', text: 'http://x.test/a?b=1', href: 'http://x.test/a?b=1' },
      { kind: 'text', text: ', puis a@b.com ou photo.png' },
    ]);
  });

  test('custom emoji of the room; an unknown name stays text', () => {
    expect(parseRich('a :pepe: b :nope: :ok_2:', { custom })).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'custom', name: 'pepe', url: 'https://cdn.test/pepe.png' },
      { kind: 'text', text: ' b :nope: ' },
      { kind: 'custom', name: 'ok_2', url: 'https://cdn.test/ok.png' },
    ]);
  });

  test('no emoji inside a link; links off: the address stays text', () => {
    expect(parseRich('https://x.com/:pepe:/', { custom })).toEqual([
      { kind: 'link', text: 'https://x.com/:pepe:/', href: 'https://x.com/:pepe:/' },
    ]);
    expect(parseRich('example.com :pepe:', { custom, links: false })).toEqual([
      { kind: 'text', text: 'example.com ' },
      { kind: 'custom', name: 'pepe', url: 'https://cdn.test/pepe.png' },
    ]);
  });

  test('a `:code:` stays as written without the lookup, or when unknown', () => {
    expect(parseRich(':rire: :inconnu:')).toEqual([{ kind: 'text', text: ':rire: :inconnu:' }]);
    expect(parseRich(':rire::+1: :inconnu:', { codes })).toEqual([
      { kind: 'emoji', text: '😂', code: 'rire' },
      { kind: 'emoji', text: '👍', code: '+1' },
      { kind: 'text', text: ' :inconnu:' },
    ]);
  });
});

describe('RichText', () => {
  const html = (text: string, o: { links?: boolean } = {}) =>
    renderToStaticMarkup(
      <p>
        <RichText text={text} custom={custom} {...o} />
      </p>,
    ).replace(/<link rel="preload"[^>]*>/g, ''); // React's hints for the pictures, not in the DOM
  // the DOM of the HTML helpers it replaced (lib/links.ts linkify + lib/emoji.ts withCustom, deleted with the chat's
  // conversion, task 3.4), as they wrote it: same elements, same attributes, same text — entities and the closing of
  // <img> aside
  const decode = (s: string) =>
    s
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
      .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/\/>/g, '>');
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
    expect(decode(html(text))).toBe(decode(old));
  });

  test('player text is never HTML', () => {
    expect(html('<img src=x onerror=alert(1)>')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
  });
});

describe('mentions', () => {
  test('cut out first, at their place; the text around them parsed as usual', () => {
    expect(
      parseRich('@Hugo vois example.com @Zoé', {
        mentions: [
          { at: 0, len: 5, name: 'Hugues', hue: 30, me: true },
          { at: 23, len: 4, name: 'Zoé', hue: null },
        ],
      }),
    ).toEqual([
      { kind: 'mention', name: 'Hugues', hue: 30, me: true },
      { kind: 'text', text: ' vois ' },
      { kind: 'link', text: 'example.com', href: 'https://example.com' },
      { kind: 'text', text: ' ' },
      { kind: 'mention', name: 'Zoé', hue: null, me: false },
    ]);
  });
  test('a mark out of order or past the text stays text', () => {
    expect(
      parseRich('@Léa', {
        mentions: [
          { at: 0, len: 9, name: 'Léa', hue: 1 },
          { at: 0, len: 4, name: 'Léa', hue: 1 },
        ],
      }),
    ).toEqual([{ kind: 'mention', name: 'Léa', hue: 1, me: false }]);
  });
  test('plain in a quote: the name given as text, no colour, no mark, and its name never parsed', () => {
    const marks = [
      { at: 0, len: 5, name: 'Hugues', hue: 30, me: true },
      { at: 10, len: 4, name: ':pepe:', hue: null },
    ];
    expect(parseRich('@Hugo et  @Zoé :pepe:', { mentions: marks, plainMentions: true, custom })).toEqual([
      { kind: 'text', text: '@Hugues' },
      { kind: 'text', text: ' et  @:pepe:' },
      { kind: 'text', text: ' ' },
      { kind: 'custom', name: 'pepe', url: 'https://cdn.test/pepe.png' },
    ]);
    expect(renderToStaticMarkup(<RichText text="@Hugo !" mentions={marks.slice(0, 1)} plainMentions />)).toBe(
      '@Hugues !',
    );
  });
  test('rendered: « @name » in its colour, mine and gone marked, never HTML', () => {
    const out = renderToStaticMarkup(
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
    expect(parseRich('@everyone @activity', { mentions: marks })).toEqual([
      { kind: 'mention', name: 'everyone', hue: null, me: true, special: true },
      { kind: 'text', text: ' ' },
      { kind: 'mention', name: 'activity', hue: null, me: false, special: true },
    ]);
    expect(renderToStaticMarkup(<RichText text="@everyone @activity" mentions={marks} />)).toBe(
      '<span class="msg-mention is-me is-special">@everyone</span> <span class="msg-mention is-special">@activity</span>',
    );
    expect(renderToStaticMarkup(<RichText text="@everyone !" mentions={marks.slice(0, 1)} plainMentions />)).toBe(
      '@everyone !',
    );
  });
});

describe('literal ranges (openspec: add-stickers-app: the names of an emoji renamed or deleted)', () => {
  test('shown as written — no picture, no code, no link —, the rest parsed as usual', () => {
    const text = 'Léa a renommé :pepe: en :ok_2: :pepe:';
    expect(
      parseRich(text, {
        custom,
        codes,
        literal: [
          { at: 24, len: 6 },
          { at: 14, len: 6 },
        ],
      }),
    ).toEqual([
      { kind: 'text', text: 'Léa a renommé :pepe:' },
      { kind: 'text', text: ' en :ok_2:' },
      { kind: 'text', text: ' ' },
      { kind: 'custom', name: 'pepe', url: 'https://cdn.test/pepe.png' },
    ]);
    expect(
      renderToStaticMarkup(<RichText text="a supprimé :pepe:" custom={custom} literal={[{ at: 11, len: 6 }]} />),
    ).toBe('a supprimé :pepe:');
  });
  test('a range past the text stays as usual', () => {
    expect(parseRich(':pepe:', { custom, literal: [{ at: 3, len: 9 }] })).toEqual([
      { kind: 'custom', name: 'pepe', url: 'https://cdn.test/pepe.png' },
    ]);
  });
});

describe('customEmojiSpans (the chat field, openspec add-stickers-app)', () => {
  test("the room's `:name:` where a message shows them: an unknown one, or one in a link, left out", () => {
    expect(customEmojiSpans('a :pepe: :inconnu::ok_2: example.com/:pepe:', custom)).toEqual([
      { at: 2, len: 6, src: 'https://cdn.test/pepe.png' },
      { at: 18, len: 6, src: 'https://cdn.test/ok.png' },
    ]);
    expect(customEmojiSpans(':pepe:', [])).toEqual([]);
  });
});
