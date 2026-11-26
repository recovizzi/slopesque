# Architecture de Slopesque

Où ranger quoi, et pourquoi. Décisions et contexte : `openspec/changes/refactor-architecture/` (refonte du
2026-11-26). Règles de jeu : `openspec/changes/define-game-concept/`.

## Vue d'ensemble

```
packages/shared    le protocole (intentions zod, événements, vues), constantes, schéma de l'environnement
packages/engines   les règles pures et testées (Demi-disque, Sondage, Roulette, cartes, robots…) : aucun I/O
apps/server        NestJS : salons en mémoire + Postgres, une activité = un module
apps/web           React : une fonctionnalité = un dossier, sur une bibliothèque de composants
apps/extension     MV3 : le panneau qui affiche apps/web
tests/e2e          Playwright : deux navigateurs avec la vraie extension contre le vrai serveur
```

Une règle de jeu vit dans `packages/engines` (pure, testée) ; le serveur l'applique et diffuse ; l'interface
l'affiche. Le protocole ne bouge qu'avec `packages/shared`, des deux côtés à la fois.

## Serveur (`apps/server/src`)

```
rooms/        le noyau des salons : il ne nomme aucune activité ni aucun jeu
  room-registry.ts   salons en mémoire, présence (grâce de 15 s), événements numérotés, emit, say, saveRules
  room-hub.service.ts rejoindre / quitter, état complet, choisir l'activité, hôte, crédit, avis de la console
  activity.ts        le contrat Activity et son décorateur @RoomActivity()
  activities.service.ts les activités, trouvées par la découverte de Nest (ordre : celui du protocole)
  activity-switch.service.ts changer d'activité (annuler, préparer, nouvelle session), aussi pour une activité
  votes.service.ts   les votes (chaque sorte de vote dit ce qui arrive quand il passe : votes.on, en onModuleInit)
  room-rt.ts         RoomRt et ses emplacements typés (RoomSlots)
activities/   une activité = un module : <nom>.service.ts (l'Activity) + <nom>.gateway.ts (ses intentions)
  chat/ disk/ poll/ wheel/ web/      les activités (chat/ : le salon sans autre activité, son seul nom)
  effects/ palmares/                 des modules, pas des activités : personne ne les choisit, aucune manche à annuler
  cards/      la table commune (places, robots, rythme, exclusion) + tdc/ tarot/ holdem/ coinche/ (chacun ses options)
chat/         messages, images, stickers, emoji, photo, aperçus de liens
realtime/     connexion (handshake, hello), IntentRunner (validation zod, accusé { ok, value | error }, débit),
              SocketServer (le serveur Socket.IO, injecté), SERVER_PACKAGE (la version, lue une fois au démarrage)
accounts/ media/ external/ db/ config/ cache/ storage/ health/
```

**Le contrat d'activité** (`rooms/activity.ts`) : `label` (son nom et son format, pour le chat : « Tarot à 5 »),
`ready` (ce format peut-il être choisi), `session` (deux choix de l'activité dont la session diffère sont un changement
d'activité : le jeu de cartes), `init` (son état depuis les règles enregistrées), `restore` / `forget` (après un
redémarrage : ce qui est perdu), `view` (sa part de l'état complet), `cancel` (au changement d'activité : annulé, ou
continué ailleurs — un sondage ouvert passe dans le chat), `choose` / `chosen`, `reset`, `left`. Chaque activité garde
son état dans `rt.slots.<clé>`, déclaré par son propre module (`declare module '../../rooms/room-rt.js'`). Ce que le
noyau sait d'autre vient des catalogues du protocole (`packages/shared`) : `READY_ACTIVITIES`, `ACTIVITY_NAMES`,
`scoreKey` / `SCORE_NAMES`, `CARD_GAMES` / `CARD_GAME_NAMES` / `CARD_PLAYERS`, `cardGameOf`, chacun construit à partir
de ce que déclare chaque domaine. L'interface lit les mêmes noms (réglages, fenêtre /activity, commandes, palmarès) :
un nom d'activité, de jeu ou de mode du Demi-disque (`DISK_MODE_NAMES`) ne s'écrit qu'une fois.

**Le contrat d'un jeu de cartes** (`activities/cards/table.ts`, `CardGame`) : ses mots (`name`, `round` — ce qu'un
changement ou un redémarrage annule —, `nextRound`, `seatsRule`), `defaultPlayers`, `label` / `choose` (son format dans
un choix d'activité : le Tarot à 4 ou à 5), puis sa manche (`init`, `restore`, `clear`, `inRound`, `turn`, `view`,
`deal`, `move`, `after`, `out`). La table commune ne nomme aucun jeu ; les options d'un seul jeu sont à son module (le
Tarot : `tarot/options.service.ts`, plis visibles et habillage des atouts, ajoutés à la vue de la table).

**Inscription par Nest** : une activité est un fournisseur marqué `@RoomActivity()`, un jeu de cartes `@TableGame()` ;
la découverte de Nest (`DiscoveryService`) les liste en `onModuleInit` (`Activities`, `CardsTable`) — pas de liste
écrite à la main, pas d'inscription dans un constructeur. Importer le module suffit.

**Ajouter une activité** : un dossier `activities/<nom>/` avec son service (`@RoomActivity()`, `implements Activity`),
sa passerelle (`@WebSocketGateway()` + `@SubscribeMessage` via `IntentRunner.inRoom`) et son module ; son domaine du
protocole (`packages/shared/src/protocol/<nom>.ts` : vue, intentions, ajouté à `intents.ts` et `index.ts`, et sa clé
dans `activityChoice` / `READY_ACTIVITIES`, son nom dans `ACTIVITY_NAMES`) ; une ligne d'import dans `activities/activities.module.ts`.

**Ajouter un jeu de cartes** :
1. ses règles dans `packages/engines` (pures, testées) ;
2. son domaine du protocole, `packages/shared/src/protocol/cards/<jeu>.ts` : sa vue, son entrée `<JEU>_GAME`
   (`key`, `name`, `players`, `score` : le nom de son classement), sa vue ajoutée à la table
   (`declare module './table.js' { interface CardGameViews { <jeu>: … } }`), ses intentions ; puis une ligne dans
   `CARD_GAMES` (`cards/table.ts`), et comme tout domaine, dans `intents.ts` et `index.ts` ;
3. son dossier `apps/server/src/activities/cards/<jeu>/` : `<jeu>.service.ts` (`@TableGame()`, `implements CardGame` :
   ses mots, ses places par défaut, sa manche ; son état dans `rt.slots.<jeu>`), `<jeu>.gateway.ts` (ses intentions),
   `<jeu>.module.ts` (imports : `RealtimeModule`, `CardsModule`, au besoin `PalmaresModule`) ;
4. une ligne : son module importé dans `activities/activities.module.ts`.

Ni le noyau (`rooms/`, `realtime/`), ni la table commune, ni `CardsActivity` ne changent. Son interface :
« Ajouter un jeu de cartes (interface) » plus bas.

Dépendances : les activités dépendent du noyau (`RoomRegistry`, `Votes`, `ActivitySwitch`), jamais du `RoomHub` ; le
noyau ne connaît les activités que par la découverte, sans importer leurs classes (pas de cycle). Une activité qui
lance une manche depuis une autre activité (« Distribuer » depuis le chat) passe par `ActivitySwitch.enter()`. Le
serveur Socket.IO s'obtient par `SocketServer` (posé une fois par `ConnectionGateway.afterInit` ; une erreur claire
avant).

## Interface (`apps/web/src`)

```
app/        la coque : App (état partagé de la coque), Header, LeftDrawer, Stage, hooks, store (zustand), net
            (Socket.IO : état complet puis événements numérotés), settings/ (onglets), pages/ (hors ligne, fatale,
            avis), styles.ts (LA liste ordonnée des feuilles de style)
design/     la bibliothèque de composants : Button, IconButton, Field, TextInput, Select, Checkbox, Segmented,
            Tabs, Modal, Drawer, Popover / Menu, Chip, Badge, Card, Timer, Avatar, Who, Icon (+ icons.tsx),
            Note, EmptyState, Choice, RichText ; tokens.css (les jetons), base.css ; kit/ (la page ?kit)
features/   une fonctionnalité = ses composants + ses styles + sa logique pure (model.ts, testée)
            chat/ (messages/ composer/ gifs/ emoji/)  poll/  wheel/  disk/  cards/ (+ tarot/ tdc/ holdem/ coinche/)
            rooms/  account/  palmares/  credit/  vote/  activity-picker/  web/
lib/        fonctions sans DOM partagées : texte en segments (rich-text.ts), liens, emoji, appareil, caches, géométrie
fx/         effets plein écran (canvas, éléments construits par le DOM)
```

Règles (vérifiées par `pnpm --filter @slopesque/web lint` : `scripts/check-source.mjs`, ESLint, `tools/check-size.mjs`) :

- **Jamais de HTML texte** : ni `innerHTML`, ni `insertAdjacentHTML`, ni `dangerouslySetInnerHTML`. React échappe le
  texte des joueurs ; un message passe par `<RichText>` (liens, emoji, codes `:rire:`, emoji du salon).
- **Les pièces de `design/`** plutôt qu'une classe `btn`, `field`, `modal`… refaite à la main. Un nouveau composant
  générique va dans `design/` (avec sa démonstration dans `kit/`) ; une variante propre à un jeu reste dans sa
  fonctionnalité.
- **Couleurs** : un jeton de `tokens.css`, ou une propriété nommée en tête de la feuille de la fonctionnalité
  (`--cg-*`, `--hd-*`, `--co-*`, `--tarot-*`). Aucune couleur en dur dans une règle.
- **Styles** : une feuille par composant ou fonctionnalité, à côté de son code, ajoutée à `app/styles.ts` à son
  niveau (jetons → base → design → app → features → fx → infobulle) ; jamais d'`import` CSS dans un composant.
- **Taille** : 300 lignes au plus par fichier (sinon un commentaire `size-exception:` dit pourquoi en tête), vérifiée
  dans tous les paquets par `tools/check-size.mjs`.
- **Hooks** : les règles des hooks et des dépendances complètes (ESLint `react-hooks`) ; une valeur qu'un effet lit
  sans devoir le relancer passe par `useEffectEvent`.
- **Logique pure à part** : calculs, géométrie, tris et libellés dans `model.ts` (testés par Vitest) ; les
  composants affichent. Un rayon du Demi-disque est une valeur 0 → 100 ; seul le composant du disque parle en
  coordonnées SVG.
- **Animations** (cartes, jetons) : impératives, hors React, en clonant les nœuds déjà rendus (une pièce qui vole
  sans modèle sur la table, comme les jetons du Hold'em, est dessinée par React dans sa propre petite racine).

**Ajouter une fonctionnalité** : `features/<nom>/` (composants, `<nom>.css`, `model.ts` + tests), la feuille
ajoutée à `app/styles.ts`, la scène branchée dans `app/Stage.tsx`, ses réglages dans `app/settings/`.

**Ajouter un jeu de cartes (interface)** : `features/cards/<jeu>/` — `<Jeu>Table` (sur les pièces communes de
`cards/` : `TableHead`, `SeatPill` / `Seats`, `Hand`, `PlayingCard`), `<Jeu>Rules` (une `Modal`), `model.ts` (libellés
et calculs, testés), ses annonces, et si besoin `<jeu>-step.tsx` (ses étapes dans la file des vues, avec les outils
de `queue.ts`) ; puis une ligne dans `CardsStage.tsx` (la table, les règles) et, s'il a des étapes, dans
`useCardsQueue.tsx`.

## Vérifier

```sh
pnpm check                                   # types, lint (ESLint, contrôles de source, tailles), tests
pnpm build && pnpm --filter @slopesque/e2e e2e   # bout en bout ; E2E_PORT=… pour un autre port, E2E_DOM=<dir> pour
                                             # garder le DOM de chaque capture (comparer avant / après)
```

Les captures de `tests/e2e/shots/` se comparent à la référence locale `tests/e2e/.baseline/` (non versionnée).
