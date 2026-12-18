// End-to-end, the Dessin app (openspec: add-draw-app): Léa opens Dessin from the launcher, makes a blank square page,
// draws a rectangle, undoes and redoes it, saves, closes (the project on the home), reloads the panel (the project is
// still there, IndexedDB) and reopens it, downloads it as a PNG; the chat folds when Dessin opens in a narrow panel.
// The editor's other steps (tools, outputs, animation, evolution…) are in draw/, one file per subject, run from the
// table below — in a wide panel `m` (the chat stays in its drawer), from the home each time, 620 px high at most
// (below it the headless window gets no mouse event). `node draw.mjs --only <step>[,<step>]` runs some alone, each
// after what it `needs` (steps.mjs); a step's name is its function's.
import { player, startServer } from './lib.mjs';
import { createRoom, enter, finish, openPair } from './room.mjs';
import { runSteps } from './steps.mjs';
import { aProject, firstProject } from './draw/project.mjs';
import { narrowPanel } from './draw/narrow.mjs';
import { openApp } from './draw/setup.mjs';
import { reopen } from './draw/reopen.mjs';
import { animatedOutputs, fromScratch, gifProject, gifRange } from './draw/animation.mjs';
import { chatFocus, colours } from './draw/colours.mjs';
import { pencil, richtextReplace, svg } from './draw/integrations.mjs';
import { outputs, sentDrawing } from './draw/outputs.mjs';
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
import { textBox, textBoxShots } from './draw/text-box.mjs';

/** What the steps need, built once: the server and the room; Léa — her first panel `l` kept: the first steps play in
 *  it — and Hugo (the host, who reads the chat) when a step needs him, entered first as in the whole suite; the wide
 *  panel `m`; the products a step needs from an earlier one, seeded when that one does not run (`makes` below). */
const SETUPS = {
  room: {
    build: async () => {
      await startServer();
      return createRoom('Dessin (e2e)');
    },
  },
  /** Léa alone, or with Hugo as the room's host when a step wants him (`hugo` in `wanted`): the host enters first. */
  lea: {
    needs: ['room'],
    build: async ({ room, wanted }) => {
      if (wanted.has('hugo')) {
        const { H, G: L, h, g: l } = await openPair(room, { label: 'draw: two players in the room' });
        return { L, l, H, h };
      }
      const L = await player('light');
      return { L, l: await enter(L, 'Léa', room) };
    },
  },
  hugo: { needs: ['lea'], build: ({ lea }) => ({ H: lea.H, h: lea.h }) },
  /** A project on Dessin's home in Léa's first panel; a panel of hers, Dessin open in it. */
  project: { needs: ['lea'], build: ({ lea }) => aProject(lea.l) },
  dessin: {
    needs: ['lea'],
    build: async ({ lea }) => {
      const p = await lea.L.open();
      await openApp(p.frame);
      return p;
    },
  },
  m: {
    needs: ['lea'],
    build: async ({ lea }) => {
      const m = await lea.L.open({ w: 1000, h: 620 });
      await openApp(m.frame);
      return m;
    },
  },
  /** A drawing of Léa's in the chat (Hugo's pencil opens it); a GIF of 14 frames open in `m`. */
  sentDrawing: { needs: ['m', 'hugo'], build: ({ m, hugo }) => sentDrawing(m, hugo.h) },
  gifProject: { needs: ['m'], build: ({ m }) => gifProject(m) },
};

/** A step that takes the wide panel only. */
const wide = (name, fn) => ({ name, needs: ['m'], run: ({ m }) => fn(m) });
/** A step that takes the wide panel and Léa's player. */
const both = (name, fn) => ({ name, needs: ['m', 'lea'], run: ({ m, lea }) => fn(m, lea.L) });
/** A step that opens its own panels. */
const own = (name, fn) => ({ name, needs: ['lea'], run: ({ lea }) => fn(lea.L) });

const STEPS = [
  { name: 'firstProject', needs: ['lea'], makes: ['project'], run: ({ lea }) => firstProject({ l: lea.l }) },
  { name: 'reopen', needs: ['lea', 'project'], makes: ['dessin'], run: ({ lea }) => reopen(lea) },
  { name: 'narrowPanel', needs: ['lea', 'dessin'], run: ({ lea, dessin }) => narrowPanel({ L: lea.L, p: dessin }) },
  own('keptUndo', keptUndo),
  wide('saving', saving),
  wide('frost', frost),
  wide('glassContrast', glassContrast),
  wide('none', none),
  wide('ink', ink),
  wide('points', points),
  wide('text', text),
  wide('textBox', textBox),
  own('textBoxShots', textBoxShots),
  both('insert', insert),
  wide('eraser', eraser),
  wide('mix', mix),
  wide('compose', compose),
  wide('colours', colours),
  wide('chatFocus', chatFocus),
  { name: 'outputs', needs: ['m', 'hugo'], makes: ['sentDrawing'], run: ({ m, hugo }) => outputs({ m, h: hugo.h }) },
  { name: 'pencil', needs: ['m', 'hugo', 'sentDrawing'], run: ({ m, hugo }) => pencil({ m, h: hugo.h }) },
  wide('richtextReplace', m => richtextReplace({ m })),
  wide('svg', svg),
  own('small', small),
  both('playAndMenus', playAndMenus),
  both('exportScroll', exportScroll),
  wide('bigSvg', bigSvg),
  wide('fromScratch', fromScratch),
  { name: 'gifRange', needs: ['m'], makes: ['gifProject'], run: ({ m }) => gifRange(m) },
  {
    name: 'animatedOutputs',
    needs: ['m', 'hugo', 'gifProject'],
    run: ({ m, hugo }) => animatedOutputs(m, hugo.h),
  },
  wide('evolution', evolution),
  wide('evolveEach', evolveEach),
  wide('evolveGroup', evolveGroup),
  wide('evolutionGesture', evolutionGesture),
  wide('evolutionDebut', evolutionDebut),
  wide('evolutionMenu', evolutionMenu),
  wide('evolutionEase', evolutionEase),
  wide('evolutionMix', evolutionMix),
  wide('evolutionMore', evolutionMore),
  wide('spanHandle', spanHandle),
  wide('nested', nested),
  wide('scopeAndKeys', scopeAndKeys),
  wide('copyPaste', copyPaste),
  wide('chain', chain),
  both('layersFold', layersFold),
  wide('escapeMenu', escapeMenu),
  wide('scopeChoice', scopeChoice),
  wide('layerSections', layerSections),
  wide('grabChosen', grabChosen),
  wide('lengthUnits', lengthUnits),
  wide('evolveVisible', evolveVisible),
  wide('manyCells', manyCells),
  wide('bannerRow', bannerRow),
  own('bannerPanels', bannerPanels),
  { name: 'v1Project', needs: ['lea', 'm'], run: ({ lea, m }) => v1Project(lea.L, m) },
];

const built = await runSteps(STEPS, SETUPS);
await finish(...[built.lea?.H, built.lea?.L].filter(Boolean));
