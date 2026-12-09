// The chat's YouTube player page (openspec: fix-chat-youtube, design.md decisions 1 and 3): YouTube plays only for a
// page that identifies itself by its Referer, which the panel (an extension's page) never sends — « Erreur 153 ». This
// fixed page, framed by the panel, frames YouTube's player (youtube-nocookie.com, through the official IFrame API):
// YouTube then gets this server's origin. It tells the panel the player's state and takes its commands by postMessage
// (packages/shared youtube-player.ts). No inline script; the server has no cookie, nothing for YouTube's script to read.
// No frame-ancestors: a video player has nothing to protect from being framed, and Firefox's extension origins are
// random per install.
import { YOUTUBE_ID, YOUTUBE_VOLUME_PARAM } from '@slopesque/shared';

/** The page (its script relative: the server may live under a path). */
export const YOUTUBE_PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Slopesque · YouTube</title>
<style>html,body,#player{margin:0;width:100%;height:100%;overflow:hidden;background:#000}</style></head>
<body><div id="player"></div><script src="../youtube.js"></script></body></html>`;

export const YOUTUBE_PAGE_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'none'",
    "script-src 'self' https://www.youtube.com",
    'frame-src https://www.youtube-nocookie.com',
    "style-src 'unsafe-inline'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; '),
  // the origin only: what YouTube asks for (an embedder identified), never the video's address
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Content-Type-Options': 'nosniff',
};

/** The page's script: the player made at once, playing after the starting volume is set (no autoplay: never a moment
 *  at the wrong volume); its state sent to the panel at each change (checked each second: the API has no event for the
 *  volume or the muting); the panel's commands taken from the frame above only. */
export const YOUTUBE_SCRIPT = `(() => {
  'use strict';
  const id = location.pathname.split('/').pop();
  if (!${YOUTUBE_ID}.test(id)) return;
  const asked = new URLSearchParams(location.search).get(${JSON.stringify(YOUTUBE_VOLUME_PARAM)});
  const volume = asked !== null && /^\\d{1,3}$/.test(asked) ? Math.min(100, Number(asked)) : null;
  // the panel above (its origin; '*' where the browser can't tell: a player's state is no secret)
  const to = (location.ancestorOrigins && location.ancestorOrigins[0]) || '*';
  const send = m => parent.postMessage(m, to);
  let player = null, ready = false, last = '';
  const report = () => {
    if (!ready) return;
    const m = {
      type: 'slp-youtube-state',
      state: player.getPlayerState(),
      muted: player.isMuted(),
      volume: player.getVolume(),
    };
    const key = JSON.stringify(m);
    if (key === last) return;
    last = key;
    send(m);
  };
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('player', {
      host: 'https://www.youtube-nocookie.com',
      videoId: id,
      width: '100%',
      height: '100%',
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: () => {
          ready = true;
          if (volume !== null) player.setVolume(volume);
          const data = player.getVideoData ? player.getVideoData() : null;
          send({ type: 'slp-youtube-ready', title: String((data && data.title) || '').slice(0, 300) });
          player.playVideo();
          report();
        },
        onStateChange: report,
      },
    });
  };
  setInterval(report, 1000);
  addEventListener('message', e => {
    const c = e.data, type = c && c.type;
    if (e.source !== parent || !ready || (type !== 'slp-youtube-command' && type !== 'slp-youtube-volume')) return;
    if (type === 'slp-youtube-command' && c.command === 'play') player.playVideo();
    else if (type === 'slp-youtube-command' && c.command === 'pause') player.pauseVideo();
    else if (type === 'slp-youtube-volume' && typeof c.volume === 'number' && c.volume >= 0 && c.volume <= 100)
      player.setVolume(Math.round(c.volume));
    report();
  });
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.append(api);
})();
`;
