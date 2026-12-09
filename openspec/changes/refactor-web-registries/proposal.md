## Why

La passe qualité ARCH-004 (audit, entrées A4-155 et A4-218) montre que l'interface connaît chaque activité et chaque
jeu de cartes partout : la coque (`app/`) branche à la main la scène, le tiroir de gauche, les classes du `<body>`,
l'onglet Partie (la liste « Activité », les réglages, ce que lisent les autres), le réducteur des évènements du salon ;
la table de cartes commune (`features/cards/`) a quatre branches dans sa scène, les annonces du Tarot dans sa file de
vues, des ternaires par jeu dans ses vols et ses libellés. Ajouter une activité touchait sept fichiers de la coque,
ajouter un jeu de cartes une quinzaine de points hors de son dossier. Le serveur, lui, trouve ses activités et ses jeux
sans liste (`@RoomActivity()`, `@TableGame()`, `refactor-card-rounds`). L'utilisateur accepte le 2026-12-07 de faire
cette refonte maintenant, avant la 0.2.0 (`DECISIONS.md` d'ARCH-004), pour une base propre aux activités et aux jeux à
venir.

Le même jour, il garde le mécanisme « Bientôt » (A4-246) pour **annoncer et préparer une application ou une
activité** : elle répond à sa commande et figure dans les menus qui lui correspondent, sans être disponible. Le retrait
des listes `READY_*` (A4-79) avait ôté de la liste « Activité » de Partie la marque « (bientôt) » : elle revient, tirée
de la déclaration de l'activité.

## What Changes

- **Un contrat et un registre par activité côté interface** : `app/activity.ts` (`ActivityDef`) dit ce que la coque, la
  fenêtre et la commande `/activity` et la bulle Salon demandent à une activité (sa scène, son icône, son image et ses
  mots dans la fenêtre, ses formats, son choix sans format, Partie : aide, titre, réglages de l'hôte, lignes lues par les
  autres) ; chaque activité déclare le sien dans son dossier (`features/<activité>/activity.tsx`), une ligne de
  `app/activities.ts` le liste. La coque ne nomme plus aucune activité que le chat (l'activité par défaut du salon).
- **Un contrat et un registre par jeu de cartes côté interface** : `features/cards/game.ts` (`CardGameUi`), la moitié
  « interface » du `CardGame` du serveur : sa table tirée des props communes de la scène, ses règles, ses pas dans la
  file des vues (avec son propre état de file), ses mots dans Partie et dans la fenêtre `/activity` ; chaque jeu déclare
  le sien dans son dossier (`<jeu>/game.tsx`), une ligne de `features/cards/games.ts` le liste. La table commune ne nomme
  plus aucun jeu.
- **Un garde-fou** : le contrôle 16 de `apps/web/scripts/check-source.mjs` (`registry-boundaries.mjs`, testé) refuse le
  nom d'une activité (hors le chat) ou d'un jeu dans la coque, et le nom d'un jeu dans la table commune — dans un import,
  une chaîne, une propriété ou une clé d'objet —, les clés lues dans le protocole.
- **« Bientôt » pour une activité** (spec `game-panels`) : une activité déclarée `soon` figure dans la liste « Activité »
  de Partie marquée « (bientôt) » et grisée, dans la fenêtre `/activity` grisée « Bientôt », et `/activity` la dit
  (« Roulette arrive bientôt : pas encore jouable. ») au lieu de la choisir. Aucune activité ne l'est aujourd'hui.
- [docs] `ARCHITECTURE.md` (« Ajouter une activité », « Ajouter un jeu de cartes (interface) ») et `CLAUDE.md`.

Rien d'autre ne change à l'écran ni sur le fil (instantanés du protocole identiques), ni dans les formats gardés ; une
seule différence de balisage : la classe `activity-<clé>` du `<body>` vaut désormais pour toute activité (le
Demi-disque gagne `activity-disk`, qu'aucune feuille ne lit).

## Capabilities

### Modified Capabilities
- `game-panels` : « Tiroir droit Profil / Extension / Partie » (une activité annoncée, « Bientôt »).
- `code-architecture` : une exigence ajoutée, « Les registres des activités et des jeux de cartes de l'interface ».

## Impact

- Code : `apps/web/src/app/` (`activity.ts`, `activities.ts` nouveaux ; `Stage.tsx`, `LeftDrawer.tsx`, `hooks.ts`,
  `room-events.ts`, `settings/GameTab.tsx`, `settings/GameInfo.tsx` ; `settings/texts.ts` retiré),
  `features/{chat,disk,wheel,cards}/activity.tsx`, `features/cards/` (`game.ts`, `games.ts`, `steps.ts`,
  `<jeu>/game.tsx`, `tarot/tarot-step.tsx`, `tarot/news.ts` ; `queue.ts` retiré), `features/activity-picker/`
  (`icons.ts` retiré), `features/chat/commands/activity.ts`, `features/apps/room-info.ts`, `features/sound/owner.ts`,
  `apps/web/scripts/registry-boundaries.mjs`.
- Tests : `app/activities.test.ts`, `features/cards/games.test.ts`, `steps.test.ts`, `look.test.ts`,
  `tarot/news.test.ts`, `scripts/registry-boundaries.test.mjs` ; une activité annoncée éprouvée dans
  `activities.test.ts`, `kinds.test.ts` et `commands/activity.test.ts`.
