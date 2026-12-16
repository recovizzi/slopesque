// End-to-end, the Propositions app (openspec: add-proposals-app): Léa and Hugo in one room. The empty state and the
// greyed CSV; Léa writes (« Publier » greyed without a title), publishes one mentioning Hugo: the card live, the red
// dot, the chat line and its mention, a click on it reads the proposition; ratings (the average hidden until my own
// rating, live after it, given from the reader or the card); « Par couronnes »; edit and delete within 15 minutes
// (no new chat line, the line removed); then 15 minutes later (the rows aged in the suite's database): no Modifier nor
// Supprimer, the server refuses a forced intent; the CSV with every average; last, the editor's bar on the glass in
// Propositions and in Texte riche, one tone for both, every text and icon readable in each tone and theme. Independent
// of the other suites.
import { startServer } from './lib.mjs';
import { createRoom, finish, openPair } from './room.mjs';
import { emptyState, publishing } from './proposals/write.mjs';
import { ratings } from './proposals/rate.mjs';
import { ordering } from './proposals/order.mjs';
import { editing, deleting } from './proposals/change.mjs';
import { tooLate } from './proposals/late.mjs';
import { csv } from './proposals/csv.mjs';
import { glassContrast } from './proposals/contrast.mjs';

await startServer();
const name = 'Propositions (e2e)';
const key = createRoom(name);

const { H, G, h, g } = await openPair(key, { label: 'proposals: two players in the room' }); // Hugo (h), the host; Léa (g), the author
const ctx = { H, G, h, g, key, room: name };
await emptyState(ctx);
await publishing(ctx);
await ratings(ctx);
await ordering(ctx);
await editing(ctx);
await deleting(ctx);
await tooLate(ctx);
await csv(ctx);
await glassContrast(ctx);

await finish(H, G);
