// End-to-end, the polls of the chat (openspec: add-poll-app; remove-poll-activity), every kind: Hugo writes each one in
// the Sondage app and sends it into the chat, answered there, closed, its results there. Choices with pictures (image,
// sticker, GIF), free answers (secret results), gradient 1D (2 ends), gradient 2D (3 and 8 corners), closed when
// everyone answered or by its author; then polls posted by Léa, not the host, through `poll:post` itself; then a poll
// answered in a panel 360 px wide. Independent of the other suites.
import { startServer } from './lib.mjs';
import { createRoom, finish } from './room.mjs';
import { png } from './page.mjs';
import { picturePolls, freePolls } from './polls/choices.mjs';
import { chatGif } from './polls/gif.mjs';
import { appPolls } from './polls/app.mjs';
import { gradient1d, gradient3, gradient8 } from './polls/gradients.mjs';
import { narrowPoll } from './polls/narrow.mjs';
import { openPlayers } from './polls/setup.mjs';

await startServer();
const key = createRoom('Sondages (e2e)');

const { H, G, h, g } = await openPlayers(key);
await chatGif({ h, g });
await picturePolls({ h, g, png });
await freePolls({ h, g });
await gradient1d({ h, g });
await gradient3({ h, g });
await gradient8({ h, g });
await appPolls({ G, H, h, g, key });
await narrowPoll({ H, h, g });

await finish(H, G);
