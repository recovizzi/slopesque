// The chat's YouTube player (openspec: fix-chat-youtube; real network to YouTube, no account): Hugo (B) sends a YouTube
// link, Léa (A, without the access to every site: the panel sets the player's volume) clicks its thumbnail — the
// server's player page, YouTube's frame asked with the server's origin as its Referer, the video plays with no
// « Erreur 153 » — and its source « Chat · YouTube » in the header's player; the chat moved to the drawer (the
// Navigateur open) then the Joueurs tab: the message gone, the video plays on, paused and resumed from the header,
// muted (the player at 0) and back; the Chat tab again: the player back in its message; « Fermer la vidéo »: the
// thumbnail back, the source gone. Run after browser() (the Chat activity, no app open); leaves no app open, the
// header's player gone.
import { check, shot, until } from '../lib.mjs';
import { closeBrowser, openBrowser } from './browser.mjs';
import { say } from '../page.mjs';
import { phaseOf } from './sound-site.mjs';

const VIDEO = 'dQw4w9WgXcQ';

/** YouTube's frame in `page` (under the server's player page). */
const youtubeFrame = page =>
  page.frames().find(x => !x.isDetached() && /^https:\/\/www\.youtube-nocookie\.com\/embed\//.test(x.url()));
/** What its video does: its time, paused, its volume; the « Erreur 15x » screen. */
const videoOf = async page =>
  (await youtubeFrame(page)
    ?.evaluate(() => {
      const v = document.querySelector('video');
      return {
        error: /Error 15\d|Erreur 15\d/.test(document.body.innerText),
        time: v?.currentTime ?? -1,
        paused: v?.paused ?? true,
        volume: v ? (v.muted ? 0 : v.volume) : -1,
      };
    })
    .catch(() => null)) ?? { error: false, time: -1, paused: true, volume: -1 };
/** The video plays: its time goes on. */
async function advancing(page, ms = 15000) {
  let first = null;
  return until(async () => {
    const v = await videoOf(page);
    if (v.error || v.paused || v.time < 0) return false;
    first ??= v.time;
    return v.time > first + 1;
  }, ms);
}

export async function chatYoutube({ A, a, b }) {
  const f = a.frame,
    referers = [];
  const onRequest = q => {
    if (q.resourceType() === 'document' && /youtube-nocookie\.com\/embed\//.test(q.url()))
      referers.push(q.headers().referer ?? '(none)');
  };
  A.ctx.on('request', onRequest);

  await say(b.frame, `regarde https://www.youtube.com/watch?v=${VIDEO}`);
  const msg = f.locator('.msg', { hasText: 'regarde' }).last(),
    preview = msg.locator('.link-preview.is-video');
  check(
    await until(async () => (await preview.locator('.lp-thumb').count()) === 1, 20000),
    'chat YouTube: the preview of the video, its thumbnail (read by the server)',
  );
  const title = (await preview.locator('.lp-title').textContent()) ?? '';
  await preview.locator('.lp-thumb').click();
  const player = preview.locator('.lp-player iframe.chat-video-frame');
  check(
    (await until(async () => (await player.count()) === 1)) &&
      new URL((await player.getAttribute('src')) ?? 'x:').pathname === `/embed/youtube/${VIDEO}`,
    "chat YouTube: one click: the server's player page in the message",
  );
  const playing = await advancing(a.page, 25000);
  const v = await videoOf(a.page);
  check(playing && !v.error, `chat YouTube: the video plays with no « Erreur 153 », no account (${JSON.stringify(v)})`);
  const origin = new URL((await player.getAttribute('src')) ?? 'x:').origin;
  check(
    referers.length > 0 && referers.every(r => r === `${origin}/`),
    `chat YouTube: YouTube's player asked with the server's origin as Referer (${referers.join(', ')})`,
  );
  await shot(a.page, '13a-chat-youtube');

  // the header's player: the source « Chat · YouTube », its title
  const head = f.getByRole('group', { name: 'Son de Slopesque' }),
    play = head.locator('.snd-play');
  check(await until(async () => (await play.count()) === 1, 12000), 'chat YouTube: the header’s player after 3 s');
  await play.hover();
  const menu = f.getByRole('dialog', { name: 'Ce qui joue' });
  check(
    await until(
      async () =>
        (await menu
          .locator('.snd-src b')
          .textContent()
          .catch(() => '')) === title &&
        (await menu
          .locator('.snd-src small')
          .textContent()
          .catch(() => '')) === 'Chat · YouTube',
    ),
    `chat YouTube: « Ce qui joue » lists it: « ${title} », « Chat · YouTube »`,
  );
  await f.locator('.chat').hover();

  // the chat in the drawer (an app open), then the Joueurs tab: the message gone, the video plays on
  await openBrowser(f);
  const drawer = f.locator('.drawer-left');
  if (!(await drawer.evaluate(e => e.offsetWidth > 0))) await f.getByRole('button', { name: 'Joueurs' }).click();
  await drawer.locator('.tab', { hasText: 'Joueurs' }).click();
  check(
    (await until(async () => (await f.locator('.msg', { hasText: 'regarde' }).count()) === 0)) &&
      (await f.locator('.chat-video-park iframe.chat-video-frame').count()) === 1 &&
      (await advancing(a.page, 25000)),
    'chat YouTube: its message no longer shown (the Joueurs tab): the player parked, the video plays on',
  );
  await play.click(); // Mettre en pause
  check(
    await until(async () => (await videoOf(a.page)).paused && (await play.getAttribute('aria-label')) === 'Reprendre'),
    'chat YouTube: paused from the header’s player, out of view',
  );
  await play.click();
  check(await advancing(a.page), 'chat YouTube: resumed from the header’s player');
  await head.getByRole('button', { name: 'Couper le son de Slopesque (M)' }).click();
  check(
    await until(async () => (await videoOf(a.page)).volume === 0),
    'chat YouTube: Slopesque muted: the player at 0 (no access to every site: the panel sets it)',
  );
  await head.getByRole('button', { name: 'Rétablir le son de Slopesque (M)' }).click();
  check(
    await until(async () => (await videoOf(a.page)).volume > 0),
    'chat YouTube: the sound back: the player heard again',
  );

  // the Chat tab: the player back in its message, still playing (moved back, the player may buffer again: the same
  // wait as its first start)
  await drawer.locator('.tab', { hasText: 'Chat' }).click();
  const back = f.locator('.msg', { hasText: 'regarde' }).last().locator('.lp-player iframe.chat-video-frame');
  check(
    (await until(async () => (await back.count()) === 1)) && (await advancing(a.page, 25000)),
    'chat YouTube: the Chat tab again: the player back in its message, playing',
  );

  // « Fermer la vidéo »: the thumbnail back, the source gone (the header's player leaves 20 s later)
  const shown = f.locator('.msg', { hasText: 'regarde' }).last().locator('.link-preview.is-video');
  await shown.getByRole('button', { name: 'Fermer la vidéo' }).click();
  let left = null;
  check(
    await until(async () => {
      left = [
        await shown.locator('.lp-thumb').count(),
        await f.locator('iframe.chat-video-frame').count(),
        !!youtubeFrame(a.page),
      ];
      return left.join() === '1,0,false';
    }),
    `chat YouTube: « Fermer la vidéo »: the thumbnail back, the player gone (${left})`,
  );
  await closeBrowser(f);
  check(
    await until(async () => (await phaseOf(f)) === 'title', 30000),
    'chat YouTube: its source gone, the header’s player leaves',
  );
  A.ctx.off('request', onRequest);
}
