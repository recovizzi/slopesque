// End-to-end, a poll continued in the chat (openspec: poll-activity, Sondage continué dans le chat), every kind: the
// activity changes while it is open, it goes on as a chat message, answered there, closed, its results there.
// Choices with pictures (image, sticker, GIF), free answers (secret results), gradient 1D (2 ends), gradient 2D
// (3 and 8 corners), closed when everyone answered or by its author; then the poll as a personal application (openspec:
// add-poll-app: posted by Léa, not the host); then the answer phase in a panel 360 px wide. Run after run.mjs
// (`pnpm e2e`), on the same port.
import { admin, failures, startServer, stopServer } from './lib.mjs';
import { png } from './run/helpers.mjs';
import { picturePolls, freePolls } from './polls/choices.mjs';
import { chatGif } from './polls/gif.mjs';
import { appPolls } from './polls/app.mjs';
import { gradient1d, gradient3, gradient8 } from './polls/gradients.mjs';
import { narrowPoll } from './polls/narrow.mjs';
import { openPlayers } from './polls/setup.mjs';

await startServer();
const key = admin('rooms:create', '--name', 'Sondages (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { H, G, h, g } = await openPlayers(key);
await chatGif({ h, g });
await picturePolls({ h, g, png });
await freePolls({ h, g });
await gradient1d({ h, g });
await gradient3({ h, g });
await gradient8({ h, g });
await appPolls({ G, H, h, g, key });
await narrowPoll({ H, h, g });

await H.close();
await G.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
