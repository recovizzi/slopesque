## 1. Spec

- [x] 1.1 [spec] `game-panels` : une activité annoncée (« Bientôt ») dans la liste « Activité », la fenêtre et la
  commande `/activity` ; `code-architecture` : « Les registres des activités et des jeux de cartes de l'interface »

## 2. Interface

- [x] 2.1 [web] Le contrat d'un jeu de cartes (`features/cards/game.ts`) et son registre (`games.ts`) ; la scène, la
  file des vues, les vols, l'avant-donne et les réglages des cartes les lisent ; les annonces et les vols propres à
  chaque jeu dans son dossier, leur logique pure testée
- [x] 2.2 [web] Le contrat d'une activité (`app/activity.ts`) et son registre (`app/activities.ts`) ; la scène, le
  tiroir de gauche, les classes du `<body>`, le réducteur des évènements, Partie, la fenêtre et la commande `/activity`,
  la bulle Salon et les sources du son les lisent
- [x] 2.3 [web] « Bientôt » : une activité déclarée `soon` dans la liste « Activité », la fenêtre et la commande,
  éprouvée par des tests unitaires
- [x] 2.4 [web] Le garde-fou : contrôle 16 de `check-source.mjs` (`registry-boundaries.mjs`, et son test)

## 3. Docs et vérification

- [x] 3.1 [docs] `ARCHITECTURE.md` (« Ajouter une activité », « Ajouter un jeu de cartes (interface) »), `CLAUDE.md`
- [x] 3.2 `pnpm check`, `pnpm build`, les huit suites e2e et la preuve visuelle
