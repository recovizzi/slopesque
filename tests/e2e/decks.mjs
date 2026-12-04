// End-to-end, the Paquets de cartes app (openspec: add-decks-app): Léa creates a trump set (pictures and an animated
// GIF) and a back, then changes the back's picture (dropped, pasted); Hugo, the host, picks them in « Partie »: both
// see them from the next deal; a back changed mid-deal waits for the next one; Léa leaves the room: Classique again;
// ten creations at most; a deletion asked first. Léa's robots' names: a set created (a twin refused, a row moved), the
// host picks it, the robots wear its names; she leaves: Slopesque's names again.
import { admin, failures, startServer, stopServer } from './lib.mjs';
import { creations } from './decks/app.mjs';
import { backPicture } from './decks/back.mjs';
import { botNames } from './decks/bots.mjs';
import { limit } from './decks/limit.mjs';
import { openPlayers } from './decks/setup.mjs';
import { backsAtTable, hostChoice } from './decks/table.mjs';

await startServer();
const key = admin('rooms:create', '--name', 'Paquets (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { H, G, h, g } = await openPlayers(key);
await creations({ G, g });
await backPicture({ G, g });
await botNames({ G, g });
await hostChoice({ H, h, g });
await backsAtTable({ h, g, key });
await limit({ h });

await H.close();
await G.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
