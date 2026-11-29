## Why

Le code a grandi jeu par jeu depuis la maquette : un `RoomHub` de 1 465 lignes (96 Ko) porte toutes les activités,
le `Gateway` toutes les intentions, et l'interface dessine encore une vingtaine de vues en HTML texte
(`lib/*-view.ts`, `LiveHtml`, icônes et messages en chaînes) à côté de React, avec une feuille de style unique de
97 Ko. Chaque nouveauté (mentions, notifications, applications personnelles) toucherait ces fichiers fourre-tout :
l'utilisateur demande (2026-11-26) de refondre maintenant l'architecture, en largeur, pour un projet propre,
évolutif et maintenable, avant les prochaines fonctionnalités.

## What Changes

- **Serveur** : un module Nest par activité (Demi-disque, Sondage, Roulette, intégrations, Cartes et chacun de
  ses jeux, effets), sur un même contrat d'activité ; un noyau de salon (présence, événements, sauvegarde) dont
  elles dépendent ; le hub ne fait plus qu'aiguiller (rejoindre, changer d'activité, votes, hôte). Chaque module
  déclare ses propres intentions WebSocket.
- **Interface** : plus aucune vue en HTML texte. Toutes les vues deviennent des composants React (`LiveHtml`,
  `Html`, `lib/*-view.ts`, `lib/html.ts` retirés ; icônes en composants ; texte du chat découpé en segments
  React). Le code est rangé par fonctionnalité (`features/<activité>/`), les règles pures séparées des vues.
- **Bibliothèque de composants** (design system) : jetons (couleurs, rayons, espacements, ombres, typographie),
  composants de base réutilisés partout (bouton, champ, liste déroulante, case, segments, onglets, fenêtre,
  tiroir, menu, pastille, badge, carte, minuteur, avatar…), styles rangés à côté de leur composant.
- **Tailles** : fichiers d'environ 300 lignes au plus (exception justifiée en tête de fichier), un composant par
  responsabilité.
- **Rendu** : identique ou meilleur ; aucun changement de règle de jeu, de protocole sur le fil ou de données.
- **Repris le 2026-11-26 (utilisateur : « profiter au maximum de nestjs pour avoir un back propre »)** : un noyau
  de salon qui ne nomme aucune activité (activités et jeux de cartes trouvés par la découverte de Nest,
  `@RoomActivity()` / `@TableGame()`), le hub réduit à l'entrée dans un salon, un module par domaine, aucun câblage
  caché ; dans l'interface, les contrôles de la bibliothèque partout et les couleurs en jetons, vérifiés par le lint.
- **Ajouté pendant la revue finale (2026-11-26, 2026-11-27)** : aucun minuteur ni aucune promesse détachée ne peut
  faire tomber le serveur ; chaque table est écrite par un seul service ; aucun élément construit à la main dans
  l'interface hors exceptions nommées.
- **Élargi le 2026-11-26 (utilisateur : « un refactor de nettoyage et de révision complet »)** :
  - `packages/shared` découpé par domaine (`protocol/` : poignée de main, salon, chat, chaque activité, chaque jeu
    de cartes, intentions), réexporté par `protocol.ts` : mêmes noms d'intentions et d'événements, mêmes formes de
    données sur le fil ;
  - une seule source pour les types d'un jeu : les vues du protocole reprennent les types des moteurs (fin des
    conversions forcées `as unknown as`) ;
  - garde-fous de qualité sur tout le monorepo : taille des fichiers (300 lignes, exception justifiée), formatage
    Prettier vérifié, lint des hooks React, `any` interdit, extension vérifiée par TypeScript (`// @ts-check`) ;
  - fichiers des moteurs de plus de 300 lignes découpés, sans changement de règle (mêmes tests) ;
  - tests de la logique pure du Hold'em et de la Coinche côté interface ;
  - vérification après chaque étape : `pnpm check`, toute la suite e2e Playwright (deux joueurs, la vraie
    extension, comptes de test) contre le serveur de dev puis la pile de production locale, captures comparées.

## Capabilities

### New Capabilities
- `code-architecture` : l'organisation du code exigée et durable — sens des dépendances entre paquets, règles et
  vues dans les moteurs, protocole par domaine figé par un instantané, catalogue unique des activités et des jeux,
  noyau des salons sans activité, activités inscrites par la découverte de Nest, un module par domaine, un service
  par table, minuteurs sûrs, couches de l'interface sans HTML texte ni élément construit à la main, contrôles de la
  bibliothèque, feuilles et couleurs, tailles de fichiers, garde-fous de `pnpm check`, tests du serveur et e2e.

- `ui-library` : la bibliothèque de composants en couches (`design/` : jetons, primitives, composites, pièces de
  jeu), ses conventions d'API et de styles, son accessibilité, sa page `?kit`, ses tests et ses garde-fous.

- `panel-persistence` : le brouillon du chat gardé sur l'appareil, par salon, 24 h après sa dernière modification.

- `card-games` (de `define-game-concept`), des exigences ajoutées les 2026-11-27 et 28 (l'utilisateur, après des
  prototypes comparés) : la barre d'enchères de la Coinche en pièces de la table — jetons pour les valeurs, pile de
  jetons pour le capot, cartes pour les atouts —, accessible et compacte ; celle du Tarot en cartes de contrat ; les
  atouts et les bouts sous le tapis ; le chelem confirmé ; la poignée en pièce de la table ; le Roi appelé dans ma
  main ; l'écart sous le tapis ; quitter la table depuis l'en-tête ; les places à toute largeur. Aucune règle de jeu
  ne change.

### Modified Capabilities
- `platform-architecture` (de `plan-slopesque-v1`) : l'exigence « Un monorepo » décrit maintenant la structure
  refondue (passerelles par module, noyau sans activité, couches de l'interface, protocole par domaine, sens des
  dépendances, `tests/e2e` et `tools/`) et ce que vérifie `pnpm check` (formatage, taille des fichiers, contrôles de
  source, instantané du protocole). Aucune règle de jeu, aucun comportement du produit, ni le protocole sur le fil
  ni les données ne changent : seules des exigences de structure ou d'outillage sont reprises.

## Impact

- `apps/server/src/rooms`, `apps/server/src/realtime` (découpés en `apps/server/src/activities/*`), `app.module.ts`.
- `apps/web/src` presque entier (`ui/`, `lib/*-view.ts`, `lib/poll.ts`, `lib/wheel.ts`, `lib/gif.ts`, `style.css`
  → `design/`, `features/`, `app/` ; toutes les feuilles listées dans `app/styles.ts`).
- Outillage : `tools/check-size.mjs` (taille de tout fichier, dans chaque paquet et `tools/`),
  `apps/web/scripts/check-source.mjs` et `source-allowlist.mjs`, `eslint.config.js` (no-any, pas de
  `as unknown as`, hooks), `.prettierrc.json` et `pnpm format:check` en tête de `pnpm check` ; `ARCHITECTURE.md` à
  la racine.
- `tests/e2e` : mêmes scénarios (sélecteurs gardés), port réglable (`E2E_PORT`) pour lancer plusieurs suites ;
  captures comparées avant / après ; `run.mjs` découpé par jalon (`run/`). Tests du serveur : ports décalés par
  `TEST_PORT_OFFSET`, tests du noyau avec `@nestjs/testing` (`test/core/`).
- `packages/shared` réorganisé (même protocole sur le fil, mêmes exports) ; `packages/engines` découpé sans
  changement de règle ; aucun changement de base de données. L'extension 0.1.0 publiée reste compatible (exigence
  levée par l'utilisateur le 2026-11-29 : `update-protocol-v2`, protocole 2).
- Pas de release pendant la refonte (décision de l'utilisateur du 2026-11-26).
