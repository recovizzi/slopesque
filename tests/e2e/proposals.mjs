// End-to-end, the Propositions app (openspec: add-proposals-app): Léa and Hugo in one room. The empty state and the
// greyed CSV; Léa writes (« Publier » greyed without a title), publishes one mentioning Hugo: the card live, the red
// dot, the chat line and its mention, a click on it reads the proposition; ratings (the average hidden until my own
// rating, live after it, given from the reader or the card); « Par couronnes »; edit and delete within 15 minutes
// (no new chat line, the line removed); then 15 minutes later (the rows aged in the suite's database): no Modifier nor
// Supprimer, the server refuses a forced intent; the CSV with every average. Run after run.mjs (`pnpm e2e`).
import { admin, failures, startServer, stopServer } from './lib.mjs';
import { openPlayers } from './proposals/setup.mjs';
import { emptyState, publishing } from './proposals/write.mjs';
import { ratings } from './proposals/rate.mjs';
import { ordering } from './proposals/order.mjs';
import { editing, deleting } from './proposals/change.mjs';
import { tooLate } from './proposals/late.mjs';
import { csv } from './proposals/csv.mjs';

await startServer();
const name = 'Propositions (e2e)';
const key = admin('rooms:create', '--name', name).match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { H, G, h, g } = await openPlayers(key); // Hugo (h), the host; Léa (g), the author
const ctx = { H, G, h, g, key, room: name };
await emptyState(ctx);
await publishing(ctx);
await ratings(ctx);
await ordering(ctx);
await editing(ctx);
await deleting(ctx);
await tooLate(ctx);
await csv(ctx);

await H.close();
await G.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
