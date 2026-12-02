// The app's scrollbar (openspec: update-scroll-area, « Barre de défilement de l'application »), in the chat of a panel
// 360 px wide: the thumb at rest (thin), near the edge (grown, drawn over the messages: nothing else moves), grabbed
// and dragged (the chat follows the pointer, even out of the chat, until it is let go), a press on the track (a
// page); then the settings drawer, its body under the same bar.
import { check, shot, until } from '../lib.mjs';
import { closeSmall, smallPanel } from './helpers.mjs';

/** Where the chat's parts are: its list's box and sizes, its first lines', the field's. */
const layout = frame =>
  frame.evaluate(() => {
    const ul = document.querySelector('.chat-stage .chat'),
      r = e => e && [...Object.values(e.getBoundingClientRect().toJSON())].map(Math.round).join(',');
    return [
      r(ul),
      ul.clientWidth,
      ul.scrollWidth,
      ...[...ul.children].slice(-3).map(r),
      r(document.querySelector('.chat-stage .chat-form')),
    ].join(' | ');
  });

export async function scrollThumb({ A, a }) {
  const small = await smallPanel(A),
    f = small.frame,
    mouse = small.page.mouse;
  const list = f.locator('.chat-stage .chat'),
    area = f.locator('.chat-stage .chat-scroll'),
    thumb = area.locator(':scope > .scroll-track > .scroll-thumb');
  const scrollTop = () => list.evaluate(ul => ul.scrollTop);
  const thumbWidth = () => thumb.evaluate(t => t.getBoundingClientRect().width);
  check(
    await until(async () => (await thumb.count()) === 1),
    'scrollbar: the chat of a 360 px panel overflows, its thin thumb over the edge',
  );
  check(
    (await list.evaluate(ul => getComputedStyle(ul).scrollbarWidth)) === 'none' && (await thumbWidth()) <= 4,
    "scrollbar: the browser's bar hidden, the thumb thin at rest (3 px)",
  );
  await shot(small.page, '02c1-scrollbar-rest-360');

  // the pointer onto the edge, beside the thumb: it grows, over the messages; nothing else moves
  const before = await layout(f),
    track = await area.locator(':scope > .scroll-track').boundingBox(),
    at = await thumb.boundingBox();
  const edgeX = track.x + track.width - 3;
  await mouse.move(edgeX - 60, track.y + 20);
  await mouse.move(edgeX, track.y + 20, { steps: 4 });
  check(
    await until(async () => (await thumbWidth()) >= 7.5 && (await area.getAttribute('data-grip')) === 'near'),
    'scrollbar: the pointer near the edge, the thumb grows (about 8 px)',
  );
  check((await layout(f)) === before, 'scrollbar: the thumb grown, the list, its lines and the field do not move');
  await shot(small.page, '02c2-scrollbar-hover-360');

  // the thumb grabbed and dragged up, then the pointer out of the chat (over the panel's header), the button held: the
  // chat follows (as much of its content as the pointer's travel along the track) until it is let go
  const from = await scrollTop(),
    x = at.x + at.width / 2,
    y = at.y + at.height / 2,
    top = (await list.boundingBox()).y;
  const ratio = (await list.evaluate(ul => ul.scrollHeight)) / track.height,
    follows = async travel => {
      const want = Math.min(from, travel * ratio),
        got = from - (await scrollTop());
      return { ok: Math.abs(got - want) <= ratio + 2, text: `${Math.round(got)} px, ${Math.round(want)} expected` };
    };
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x - 40, y - 50, { steps: 5 });
  let r = await follows(50);
  check(
    r.ok && (await area.getAttribute('data-grip')) === 'drag',
    `scrollbar: the thumb dragged 50 px up scrolls the chat by as much of its content (${r.text})`,
  );
  await mouse.move(x - 120, top - 30, { steps: 5 }); // out of the chat, over the header
  r = await follows(y - (top - 30));
  check(r.ok, `scrollbar: the pointer out of the chat, the button held: it still follows (${r.text})`);
  check((await thumbWidth()) >= 7.5, 'scrollbar: the thumb stays grown while it is dragged');
  await shot(small.page, '02c3-scrollbar-drag-360');
  await mouse.up();
  const after = await scrollTop();
  await mouse.move(x - 120, y, { steps: 3 });
  check(
    (await scrollTop()) === after &&
      (await until(async () => (await area.getAttribute('data-grip')) === null && (await thumbWidth()) <= 4)),
    'scrollbar: let go, the pointer moves nothing and the thumb is thin again',
  );

  // a press on the track under the thumb: a page down (90 % of the view), held at the end
  const t2 = await thumb.boundingBox(),
    { page, room } = await list.evaluate(ul => ({
      page: ul.clientHeight,
      room: ul.scrollHeight - ul.clientHeight - ul.scrollTop,
    }));
  await mouse.click(edgeX, Math.min(track.y + track.height - 4, t2.y + t2.height + 20));
  const want = Math.min(page * 0.9, room);
  let paged = 0;
  check(
    await until(async () => Math.abs((paged = (await scrollTop()) - after) - want) <= 2, 2000),
    `scrollbar: a press on the track under the thumb scrolls a page down (${Math.round(paged)} px, ${Math.round(want)} expected)`,
  );

  // the settings drawer: its body under the same bar
  await f.locator('.bar .avatar').click();
  await until(async () => (await f.locator('body.right-open').count()) === 1);
  const body = f.locator('.drawer-right .drawer-body');
  check(
    (await body.evaluate(e => e.parentElement.classList.contains('scroll-area'))) &&
      (await body.evaluate(e => getComputedStyle(e).scrollbarWidth)) === 'none',
    "scrollbar: the settings drawer's body is a ScrollArea (no browser bar)",
  );
  await f.locator('.drawer-right').hover();
  await shot(small.page, '02c4-scrollbar-settings-360');
  await small.page.keyboard.press('Escape');
  await closeSmall(small, a);
}
