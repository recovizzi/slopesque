// End-to-end, the Dessin app (openspec: add-draw-app): Léa opens Dessin from the launcher, makes a blank square page,
// draws a rectangle, undoes and redoes it, saves, closes (the project on the home), reloads the panel (the project is
// still there, IndexedDB) and reopens it, downloads it as a PNG; the chat folds when Dessin opens in a narrow panel.
// Later steps (tools, outputs, animation) go in their own files in draw/, called from here.
import { admin, failures, prepareShots, startServer, stopServer } from './lib.mjs';
import { firstProject } from './draw/project.mjs';
import { narrowPanel } from './draw/narrow.mjs';
import { openApp } from './draw/setup.mjs';
import { reopen } from './draw/reopen.mjs';
import { openPlayers } from './draw/setup.mjs';
import { animatedOutputs, fromScratch, gifRange } from './draw/animation.mjs';
import { chatFocus, colours } from './draw/colours.mjs';
import { pencil, richtextReplace, svg } from './draw/integrations.mjs';
import { outputs } from './draw/outputs.mjs';
import { small } from './draw/small.mjs';
import { bigSvg, exportScroll, playAndMenus } from './draw/round3.mjs';
import { eraser } from './draw/erase.mjs';
import { evolution } from './draw/evolution.mjs';
import { evolutionMore, spanHandle } from './draw/motion.mjs';
import { nested } from './draw/nested.mjs';
import { chain, copyPaste, layersFold, scopeAndKeys } from './draw/round4.mjs';
import { v1Project } from './draw/v1.mjs';
import { escapeMenu } from './draw/escape.mjs';
import { bannerRow, grabChosen, layerSections, lengthUnits, round5Panels, scopeChoice } from './draw/round5.mjs';
import { evolveVisible } from './draw/presence.mjs';
import { manyCells } from './draw/cells.mjs';
import { mix } from './draw/mix.mjs';
import { compose } from './draw/compose.mjs';
import { frost } from './draw/glass.mjs';
import { keptUndo, none, saving } from './draw/round2.mjs';
import { ink, points, text } from './draw/tools.mjs';

prepareShots();
await startServer();
const key = admin('rooms:create', '--name', 'Dessin (e2e)').match(/[A-Z0-9]{4}-[A-Z0-9]{4}/)[0];

const { H, G: L, h, g: l } = await openPlayers(key);
await firstProject({ l });
const p = await reopen({ L, l });
await narrowPanel({ L, p });
await keptUndo(L);

// ---- the editor's own steps, in a wide panel (the chat stays in its drawer), from the home each time. 620 px high at
// most: below it the headless window gets no mouse event
const m = await L.open({ w: 1000, h: 620 });
await openApp(m.frame);
await saving(m);
await frost(m);
await none(m);
await ink(m);
await points(m);
await text(m);
await eraser(m);
await mix(m);
await compose(m);
await colours(m);
await chatFocus(m);
await outputs({ m, h });
await pencil({ m, h });
await richtextReplace({ m });
await svg(m);
await small(L);
await playAndMenus(m, L);
await exportScroll(m, L);
await bigSvg(m);
await fromScratch(m);
await gifRange(m);
await animatedOutputs(m, h);
await evolution(m);
await evolutionMore(m);
await spanHandle(m);
await nested(m);
await scopeAndKeys(m);
await copyPaste(m);
await chain(m);
await layersFold(m, L);
await escapeMenu(m);
await scopeChoice(m);
await layerSections(m);
await grabChosen(m);
await lengthUnits(m);
await evolveVisible(m);
await manyCells(m);
await bannerRow(m);
await round5Panels(L);
await v1Project(L, m);

await H.close();
await L.close();
await stopServer();
console.log(failures() ? `\n${failures()} échec(s).` : '\nTout est bon.');
process.exit(failures() ? 1 : 0);
