// End-to-end, the Dessin app (openspec: add-draw-app): Léa opens Dessin from the launcher, makes a blank square page,
// draws a rectangle, undoes and redoes it, saves, closes (the project on the home), reloads the panel (the project is
// still there, IndexedDB) and reopens it, downloads it as a PNG; the chat folds when Dessin opens in a narrow panel.
// The editor's other steps (tools, outputs, animation, evolution…) are in draw/, one file per subject, called from here.
import { startServer } from './lib.mjs';
import { createRoom, finish, openPair } from './room.mjs';
import { firstProject } from './draw/project.mjs';
import { narrowPanel } from './draw/narrow.mjs';
import { openApp } from './draw/setup.mjs';
import { reopen } from './draw/reopen.mjs';
import { animatedOutputs, fromScratch, gifRange } from './draw/animation.mjs';
import { chatFocus, colours } from './draw/colours.mjs';
import { pencil, richtextReplace, svg } from './draw/integrations.mjs';
import { outputs } from './draw/outputs.mjs';
import { small } from './draw/small.mjs';
import { bigSvg, exportScroll } from './draw/export-svg.mjs';
import { playAndMenus } from './draw/menus.mjs';
import { eraser } from './draw/erase.mjs';
import { evolution, evolveEach, evolveGroup } from './draw/evolution.mjs';
import { evolutionGesture } from './draw/evolution-gesture.mjs';
import { evolutionDebut } from './draw/evolution-debut.mjs';
import { evolutionMenu } from './draw/evolution-menu.mjs';
import { evolutionEase } from './draw/evolution-ease.mjs';
import { evolutionMix } from './draw/evolution-mix.mjs';
import { evolutionMore, spanHandle } from './draw/motion.mjs';
import { nested } from './draw/nested.mjs';
import { copyPaste, layersFold } from './draw/layers-panel.mjs';
import { chain, scopeAndKeys } from './draw/strip-keys.mjs';
import { v1Project } from './draw/v1.mjs';
import { escapeMenu } from './draw/escape.mjs';
import { bannerPanels, bannerRow, lengthUnits } from './draw/evolution-banner.mjs';
import { grabChosen, layerSections } from './draw/layer-grab.mjs';
import { scopeChoice } from './draw/scope-choice.mjs';
import { evolveVisible } from './draw/presence.mjs';
import { manyCells } from './draw/cells.mjs';
import { mix } from './draw/mix.mjs';
import { compose } from './draw/compose.mjs';
import { frost } from './draw/glass.mjs';
import { glassContrast } from './draw/contrast.mjs';
import { none } from './draw/none.mjs';
import { keptUndo, saving } from './draw/saving.mjs';
import { ink, points, text } from './draw/tools.mjs';
import { insert } from './draw/insert.mjs';

await startServer();
const key = createRoom('Dessin (e2e)');

const { H, G: L, h, g: l } = await openPair(key, { label: 'draw: two players in the room' });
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
await glassContrast(m);
await none(m);
await ink(m);
await points(m);
await text(m);
await insert(m, L);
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
await evolveEach(m);
await evolveGroup(m);
await evolutionGesture(m);
await evolutionDebut(m);
await evolutionMenu(m);
await evolutionEase(m);
await evolutionMix(m);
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
await bannerPanels(L);
await v1Project(L, m);

await finish(H, L);
