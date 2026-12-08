// What a link preview reads of a page: its meta tags and the card they make.
import { describe, expect, it } from 'vitest';
import { cardFields, pageMeta } from '../../src/external/page-meta.js';

describe('pageMeta', () => {
  it('reads og:*, twitter:* and description meta tags and the title, names in lower case', () => {
    const m = pageMeta(
      `<html><head><TITLE>Plain title</TITLE>
       <meta property="og:title" content="OG title">
       <meta name="Twitter:Image" content="/pic.png">
       <meta name="description" content="A page">
       <meta charset="utf-8"></head></html>`,
    );
    expect(m).toEqual({
      title: 'Plain title',
      'og:title': 'OG title',
      'twitter:image': '/pic.png',
      description: 'A page',
    });
  });

  it('keeps the first of a name and decodes the entities and numeric references', () => {
    const m = pageMeta(
      `<meta property="og:title" content="Tom &amp; Jerry &lt;3 &quot;hi&quot; &#233; &#x1F600;">
       <meta property="og:title" content="second">
       <title> A &amp; B </title>`,
    );
    expect(m['og:title']).toBe('Tom & Jerry <3 "hi" é 😀');
    expect(m.title).toBe('A & B');
  });

  it('reads a value whole, whatever quotes it holds: an apostrophe in double quotes, a `>` inside a value', () => {
    const m = pageMeta(
      `<meta property="og:title" content="L'été est là">
       <meta content='Il a dit "bonjour"' name='description'>
       <meta property="og:site_name" content="A > B">
       <meta name=twitter:title content=Bare>
       <meta property="og:description" content="name='trap' property='trap'">`,
    );
    expect(m).toEqual({
      'og:title': "L'été est là",
      description: 'Il a dit "bonjour"',
      'og:site_name': 'A > B',
      'twitter:title': 'Bare',
      'og:description': "name='trap' property='trap'",
    });
  });

  it('decodes the references in one pass, and leaves one that is no character as written', () => {
    const m = pageMeta(
      `<meta property="og:title" content="&amp;lt;b&amp;gt; &#99999999; &nope; &#39;ok&apos; d&#x27;abord&nbsp;!">`,
    );
    expect(m['og:title']).toBe("&lt;b&gt; &#99999999; &nope; 'ok' d'abord\u00a0!");
  });

  it('reads only the first 300 000 characters', () => {
    const m = pageMeta(`${' '.repeat(300_000)}<meta property="og:title" content="late">`);
    expect(m['og:title']).toBeUndefined();
  });

  it('gives nothing for a page without meta tags', () => {
    expect(pageMeta('<p>hello</p>')).toEqual({});
  });
});

describe('cardFields', () => {
  it('takes Open Graph first, then Twitter, then the page', () => {
    const c = cardFields(
      {
        'og:title': 'T',
        title: 'ignored',
        'twitter:description': 'D',
        'twitter:image': 'x.png',
        'og:site_name': 'Site',
      },
      'https://www.example.com/a/b',
    );
    expect(c).toEqual({ site: 'Site', title: 'T', text: 'D', image: 'https://www.example.com/a/x.png' });
  });

  it('falls back to the host without « www. » and to no text, no image', () => {
    expect(cardFields({ title: 'Only' }, 'https://www.example.com/')).toEqual({
      site: 'example.com',
      title: 'Only',
      text: null,
      image: null,
    });
  });

  it('cuts the title at 200 characters and the description at 300, and is null without a title', () => {
    const c = cardFields({ title: 'a'.repeat(300), description: 'b'.repeat(400) }, 'https://e.test/');
    expect(c?.title).toHaveLength(200);
    expect(c?.text).toHaveLength(300);
    expect(cardFields({ description: 'x' }, 'https://e.test/')).toBeNull();
  });

  it('keeps the card without its image when the image is no address', () => {
    expect(cardFields({ title: 'T', 'og:image': 'http://[bad' }, 'https://e.test/')).toEqual({
      site: 'e.test',
      title: 'T',
      text: null,
      image: null,
    });
  });
});
