// End-to-end: two players with the real extension, the real server and its services (`pnpm services:up`, `pnpm build`).
// The steps (one file per milestone, in `run/`) are run in order, the players and pages passed explicitly.
import { admin, failures, prepareShots, startServer, stopServer } from './lib.mjs';
import { appsCommand } from './run/apps-command.mjs';
import { apps } from './run/apps.mjs';
import { browser } from './run/browser.mjs';
import { cards } from './run/cards.mjs';
import { effects } from './run/effects.mjs';
import { chat } from './run/chat.mjs';
import { chatExtras } from './run/chat-extras.mjs';
import { chatYoutube } from './run/chat-youtube.mjs';
import { commandsExtras } from './run/commands-extras.mjs';
import { commands } from './run/commands.mjs';
import { games } from './run/games.mjs';
import { gifs } from './run/gifs.mjs';
import { gamesExtras } from './run/games-extras.mjs';
import { imageFormats } from './run/image-formats.mjs';
import { imageViewer } from './run/image-viewer.mjs';
import { iconBadge } from './run/icon-badge.mjs';
import { mentions } from './run/mentions.mjs';
import { specialMentions } from './run/special-mentions.mjs';
import { messageEdit } from './run/message-edit.mjs';
import { narrowOffline } from './run/narrow.mjs';
import { persistent } from './run/persistent.mjs';
import { pictures } from './run/pictures.mjs';
import { picturesExtras } from './run/pictures-extras.mjs';
import { restart } from './run/restart.mjs';
import { scrollThumb } from './run/scroll-thumb.mjs';
import { sound } from './run/sound.mjs';
import { soundSources } from './run/sound-sources.mjs';
import { soundOffPage } from './run/sound-off-page.mjs';
import { keepAlive } from './run/keepalive.mjs';
import { richtextApp } from './run/richtext-app.mjs';
import { richtextTables } from './run/richtext-tables.mjs';
import { richtextMedia } from './run/richtext-media.mjs';
import { stickersApp } from './run/stickers-app.mjs';
import { colour, roomsAccount } from './run/rooms-account.mjs';
import { unread } from './run/unread.mjs';

prepareShots();
await startServer();
const key = admin('rooms:create', '--name', 'Les pays (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { A, B, a, b } = await chat({ key });
await chatExtras({ A, B, a, b });
await scrollThumb({ A, a });
await mentions({ A, B, a, b });
await specialMentions({ A, B, a, b });
await messageEdit({ A, B, a, b });
await pictures({ a, b });
await gifs({ a, b });
await picturesExtras({ a, b });
await imageViewer({ A, B, a, b });
await imageFormats({ a, b });
await commands({ A, a, b });
await commandsExtras({ a, b, key });
await colour({ a, b });
await games({ a, b });
await gamesExtras({ a, b });
await unread({ A, a, b });
await iconBadge({ A, a, b, key });
await cards({ a, b });
await effects({ a, b });
await appsCommand({ a });
await apps({ A, a, b });
await browser({ A, a, b });
await chatYoutube({ A, a, b });
await sound({ A, B, a, b });
await soundSources({ B, b });
await soundOffPage({ b });
await keepAlive({ B, a, b });
await stickersApp({ B, a, b });
await richtextApp({ A, a, b });
await richtextTables({ A, B, a, b });
await richtextMedia({ a, b });
await narrowOffline({ A, a, b });
await restart({ A, a, b, key });
await persistent();
const D = await roomsAccount({
  key: admin('rooms:create', '--name', 'Autre salon (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0],
  other: b.code,
});
await D.close();

await A.close();
await B.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s)` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
