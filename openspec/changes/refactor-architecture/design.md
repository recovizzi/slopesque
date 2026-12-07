## Context

Mesures du 2026-11-26 (14 600 lignes de TS/TSX/CSS hors moteurs de test) :

- **Serveur** : `rooms/room-hub.service.ts` 1 465 lignes / 96 Ko — salons en mémoire, présence, chat (images,
  stickers, emoji), activités (Demi-disque, Sondage et sondages du chat, Roulette, intégrations, Palmarès), quatre
  jeux de cartes et leurs robots, effets, avis de la console. `realtime/gateway.ts` 300 lignes / 22 Ko : connexion
  et ~90 intentions dans une seule classe. L'état d'un salon (`RoomRt`) mélange les champs de toutes les activités.
- **Interface** : React + zustand, mais une vingtaine de vues héritées de la maquette restent en HTML texte —
  `lib/holdem-view.ts`, `coinche-view.ts`, `tarot-view.ts`, `cards.ts`, `poll.ts`, `wheel.ts`, `disk.ts`,
  `amphi.ts`, `stats.ts`, `gif.ts` (classe DOM), `emoji.ts`, `icons.ts` (SVG en chaînes), le texte du chat
  (`textHtml`) —, branchées par `LiveHtml` / `Html` (`dangerouslySetInnerHTML`), avec l'échappement manuel `esc()`.
  `ui/Chat.tsx` 498 lignes, `App.tsx` 422 lignes (réglages, profil, pages d'erreur mêlés), `style.css` 1 191
  lignes / 97 Ko d'un seul tenant (sections par fonctionnalité, jetons de couleur déjà présents).
- **Filets** : `pnpm check` (types, lint, tests moteurs et serveur), e2e Playwright (`run.mjs`, `polls.mjs`,
  `cards.mjs`, `holdem.mjs`, `coinche.mjs` ; ~200 vérifications, sélecteurs par classes CSS), captures
  `tests/e2e/shots/`.

Décisions de l'utilisateur (2026-11-26) : modules Nest par activité (« le but est d'avoir du code propre, évolutif
et maintenable ») ; purger dès maintenant tout le HTML texte du frontend pour un code React propre, segmenté et
organisé ; une bibliothèque de composants réutilisés pour un style et un design system cohérents ; des fichiers de
taille cohérente.

## Goals / Non-Goals

**Goals:**
- Un module serveur par activité, sur un contrat commun ; ajouter un jeu ou une activité sans toucher au noyau.
- Zéro HTML texte dans `apps/web` : ni `innerHTML`, ni `dangerouslySetInnerHTML`, ni `esc()` (React échappe).
- Une bibliothèque de composants (`design/`) utilisée par toutes les fonctionnalités ; jetons centralisés.
- Code rangé par fonctionnalité ; règles pures (calculs, géométrie) séparées des composants et testées.
- Fichiers d'environ 300 lignes au plus.
- Rendu identique ou meilleur, mêmes parcours (e2e verts à chaque étape).

**Non-Goals:**
- Changer une règle de jeu, le protocole sur le fil (noms des intentions et des événements, forme des données) ou
  la base. (`packages/shared` et `packages/engines` sont réorganisés depuis le 2026-11-26, sans changer ce qu'ils
  font : décisions 8 à 11.)
- Changer de pile (pas de nouveau framework CSS, pas de routeur, pas de bibliothèque d'interface externe).
- Refaire l'apparence : seules les incohérences visibles (deux boutons qui diffèrent pour rien…) sont alignées.
- Les effets plein écran sur canvas (`fx/`) : impératifs par nature, ils restent tels quels (sans HTML texte).

## Decisions

### 1. Serveur : un module Nest par activité, autour d'un noyau de salon
```
apps/server/src/
  rooms/            noyau : RoomRegistry (salons en mémoire, présence, seq, emit, say, saveRules, connected),
                    RoomHub (rejoindre / quitter, état complet, changer d'activité, votes, hôte, crédit),
                    activity.ts (le contrat), rooms.service.ts
  activities/
    disk/  poll/ (sondage + sondages du chat)  wheel/  web/  effects/  palmares/
    cards/  table (places, robots, rythme, exclusion) + tdc/  tarot/  holdem/  coinche/
  chat/             messages, images, stickers, emoji, photo, aperçus de liens
  realtime/         connexion (handshake, hello), exécution validée d'une intention (IntentRunner)
```
Contrat `Activity` (jeton d'injection `ACTIVITIES`, plusieurs fournisseurs ; remplacé par la découverte, décision 12) : `key`, `init(room)` (son état depuis
les règles enregistrées), `view(rt, me)` (sa part de `RoomState`), `cancel(rt, to)` (ce qui est perdu quand on
change d'activité), `onLeave(rt, id)`, `restore(rt)` après redémarrage. Chaque activité garde son état dans
`rt.slots[key]` (typé par l'activité) au lieu de champs dans `RoomRt`. Chaque module a sa classe
`@WebSocketGateway()` (Nest réunit les passerelles d'un même espace) qui déclare ses `@SubscribeMessage` via
l'`IntentRunner` commun (validation zod, accusé `{ ok, value | error }`, limites de débit).
Les activités dépendent du `RoomRegistry`, jamais du `RoomHub` : pas de dépendance circulaire.
*Alternative rejetée* : classes simples appelées par le hub (moins standard, pas d'injection : tests et
dépendances à la main) — choix de l'utilisateur.

> **Réalisé autrement (bilan du 2026-11-27, voir décision 12)** : le noyau s'est découpé plus finement que l'arbre
> ci-dessus. `rooms/` garde `RoomRegistry` (salons en mémoire, joueurs connectés, `saveRules` / `setLive`), mais
> l'émission est à `RoomEvents`, les lignes du salon à `RoomVoice`, les membres à `RoomMembers`, les classements à
> `Scores`, les votes à `Votes`, l'aiguillage d'activité à `ActivitySwitch` ; le moyeu (`HubModule`) réunit `RoomHub`
> (qui n'aiguille plus que l'entrée dans un salon), `Presence`, `RoomHost`, `SocialCredit`, `RoomStates`,
> `AdminNotices`. Le contrat `Activity` est devenu `key`, `label`, `view` et, au besoin, `ready`, `session`, `init`,
> `restore`, `forget`, `cancel`, `choose`, `chosen`, `reset`, `left` (`onLeave` → `left`) ; les activités sont
> trouvées par la découverte de Nest (`@RoomActivity()`), plus par le jeton `ACTIVITIES`. `rt.slots.<clé>` est typé
> par augmentation de `RoomSlots` dans le module de l'activité. Le chat sans autre activité est lui aussi une
> activité (`activities/chat/`). Les activités dépendent des services du noyau (pas seulement du `RoomRegistry`),
> jamais du moyeu. Exigences : `code-architecture` (« Noyau des salons sans activité », « Activités et jeux inscrits
> par la découverte de Nest », « Un module Nest par domaine »).

### 2. Interface : React partout, rangé par fonctionnalité
```
apps/web/src/
  app/        App, Shell (barre, tiroirs), pages d'état (hors ligne, fatale), réglages (onglets), store, net
  design/     la bibliothèque de composants + tokens.css, base.css
  features/   chat/  poll/  wheel/  disk/  cards/ (table commune, carte SVG, main, places) + tarot/ holdem/
              coinche/ tdc/  rooms/  account/  palmares/  credit/  vote/  activity-picker/  web/  effects/
  lib/        fonctions pures sans DOM (device, liens → segments, commandes, caches)
  fx/         effets canvas (inchangés)
```
Une fonctionnalité = ses composants, ses styles (`*.css` à côté), sa logique pure (`model.ts`, testée par Vitest)
et ses hooks. Les vues en chaînes sont réécrites en composants qui produisent **le même DOM** (mêmes classes) :
le rendu reste identique et les e2e restent le filet. Le texte des messages (liens, emoji, codes `:rire:`,
emoji personnalisés) devient une liste de segments rendue par un composant. Les icônes deviennent des composants
(`<Icon name>` sur un registre de tracés SVG). `GifPop` (classe DOM) devient un composant. Le sélecteur d'emoji
reste l'élément `emoji-picker-element` (web component, patché), enveloppé dans un composant.
Les animations de cartes (vol, ramassage) restent impératives mais clonent les nœuds déjà rendus au lieu
d'écrire du HTML.
*Alternative rejetée* : garder les vues en chaînes et ne faire que les ranger (proposé, refusé : « purger le code
pour passer entièrement à un format propre »).

> **Réalisé autrement (bilan du 2026-11-27)** : pas de `features/effects/` ni de `features/tdc/` au premier niveau :
> les effets restent dans `fx/`, le Trou du cul est `features/cards/tdc/`. `lib/` est sans DOM sauf deux exceptions
> nommées (copie de secours `clipboard.ts`, image allégée `light-image.ts`) et, comme `design/`, n'importe rien de
> `features/` ni d'`app/` (vérifié par `check-source.mjs`). `GifPop` est devenu `GifPicker` ; la fenêtre emoji, l'infobulle
> (`HoverTip`) et les fenêtres près d'un bouton (`Floating`) sont en React (tâche 7.1). Les vols de jetons du
> Hold'em sont dessinés par React dans leur propre petite racine. Exigences : `code-architecture` (« Couches de
> l'interface », « Interface sans HTML texte ni élément construit à la main »).

### 3. Bibliothèque de composants (`design/`)
Jetons dans `design/tokens.css` (couleurs claires / sombres, rayons, espacements, ombres, tailles de texte, durées)
— les valeurs actuelles, nommées. Composants : `Button` (variantes primaire / fantôme / danger, tailles), `IconButton`,
`Field` (libellé + aide + erreur), `TextInput`, `Select`, `Checkbox`, `Segmented`, `Tabs`, `Modal`, `Drawer`,
`Menu` / `Popover` (fermés par Échap et clic dehors), `Chip`, `Badge`, `Card`, `Timer`, `Avatar`, `Who`, `Icon`,
`EmptyState`, `Note`. Chaque composant garde les classes CSS actuelles (`btn`, `icon-btn`, `field`, `seg-group`,
`chip`, `modal`…) : le rendu et les sélecteurs e2e ne bougent pas. Une page de démonstration en mode dev
(`?kit`) montre chaque composant clair et sombre.
*Alternatives rejetées* : CSS Modules (classes hachées : casse les sélecteurs e2e et le thème global) ; une
bibliothèque externe (poids dans l'extension, autre apparence).

> **Complété (bilan du 2026-11-27)** : la bibliothèque compte aussi `Pressable` (zone cliquable nue), `FileInput`,
> `Range`, `Choice`, `Floating`, `HoverTip`, `RichText` et `LinkButton` ; `Menu` était dans `Popover.tsx`, `EmptyState`
> dans `Note.tsx` (depuis 9.8 et 9.9 : `composites/Menu.tsx`, `composites/EmptyState.tsx`) ; tout est exporté par `design/index.ts`. Le catalogue des pièces et leur évolution relèvent de la
> capacité `ui-library` ; `code-architecture` n'en garde que la règle (« Contrôles de la bibliothèque de composants »).

### 4. Styles à côté des composants
`style.css` est découpé : `design/*.css` (base, jetons, composants) et `features/<x>/<x>.css` importés par leur
composant. Ordre de cascade : jetons → base → composants → fonctionnalités. Aucune valeur de couleur en dur hors des
jetons.
*Alternative rejetée* : une feuille unique rangée en sections (déjà le cas : 97 Ko, introuvable).

> **Remplacé (bilan du 2026-11-27)** : les feuilles vivent bien à côté de leur code, mais **aucun composant ne les
> importe** : `app/styles.ts` est la seule liste, ordonnée, de toutes les feuilles (jetons → base → `design/` →
> `app/` → fonctionnalités → effets → infobulle → `?kit`), pour un ordre de cascade lisible et unique ; l'import d'une
> feuille par un composant fait échouer `check-source.mjs`. « Aucune couleur en dur » vaut aussi dans les `.ts` /
> `.tsx` (décision 13).

### 5. Tailles et lisibilité
Environ 300 lignes au plus par fichier (une exception dit pourquoi en tête) ; lignes ≤ 140 caractères dans le
nouveau code ; un composant par responsabilité. Une règle de lint vérifie la longueur des fichiers.

> **Réalisé autrement (bilan du 2026-11-27)** : la longueur des lignes est celle de Prettier (`printWidth: 120`,
> `.prettierrc.json`), pas 140. La taille des fichiers est vérifiée par `tools/check-size.mjs` (300 lignes, exception
> par un commentaire `size-exception:` dans les cinq premières lignes), lancé par le `lint` de chaque paquet et par
> `pnpm lint:tools` ; aucun fichier n'a d'exception aujourd'hui.

### 6. Vérification à chaque étape
`pnpm check` et toute la suite e2e verts à chaque commit ; captures avant (référence prise sur `main` avant la
refonte) et après comparées à l'œil, fonctionnalité par fonctionnalité. Le port des e2e devient réglable
(`E2E_PORT`) pour lancer plusieurs suites en parallèle.

> **Complété (bilan du 2026-11-27)** : les tests d'intégration du serveur ont aussi chacun leur port (un port libre
> choisi au démarrage depuis ARCH-004), pour deux suites à la fois (deux worktrees).

### 7. Ordre et parallélisme
1. Fondations : port e2e, captures de référence, `design/` (jetons, composants, page `?kit`), `Icon`, découpe du CSS,
   squelette `app/` et `features/`, segments du texte du chat.
2. En parallèle (branches séparées, fichiers disjoints) : serveur (modules d'activité) ; Sondage + Roulette ;
   Cartes (table commune + Tarot + Trou du cul, puis Hold'em + Coinche) ; Chat (messages, emoji, GIF, liens,
   votes, crédit) ; Demi-disque + Amphithéâtre + Palmarès + salons + compte + choix d'activité + intégrations.
3. Nettoyage : suppression de `LiveHtml`, `Html`, `lib/html.ts`, des `*-view.ts` ; contrôle « zéro HTML texte » ;
   documentation (`ARCHITECTURE.md`, CLAUDE.md).
*Alternative rejetée* : tout d'un bloc (impossible à vérifier, conflits).

### 8. `packages/shared` : le protocole découpé par domaine (élargissement du 2026-11-26)
```
packages/shared/src/protocol/
  handshake.ts  room.ts (RoomState, membres, événements numérotés)  chat.ts  disk.ts  poll.ts  wheel.ts
  web.ts  palmares.ts  cards/ (table commune + tdc.ts tarot.ts holdem.ts coinche.ts)  intents.ts (le registre)
packages/shared/src/protocol.ts   réexporte tout (aucun import à changer ailleurs)
```
Chaque domaine porte ses types et ses schémas zod d'intentions ; `intents.ts` les réunit dans le registre
`intents` (mêmes noms, mêmes schémas). Un test vérifie que la liste des intentions et leurs schémas sont les mêmes
qu'avant le découpage.
*Alternative rejetée* : un paquet par domaine (trop de plomberie pour un monorepo de cette taille).

> **Réalisé (bilan du 2026-11-27)** : les domaines sont `handshake.ts`, `room.ts`, `chat.ts`, `disk.ts`, `poll.ts`,
> `wheel.ts`, `web.ts`, `effects.ts`, `palmares.ts`, `cards/` (`card.ts`, `table.ts`, `tdc.ts`, `tarot.ts`,
> `holdem.ts`, `coinche.ts`), `common.ts` (aides internes : `same`, `keysOf`, `literals`) et `intents.ts` ;
> `protocol/index.ts` réexporte les types de chaque domaine et ses valeurs publiques nommées une à une, `protocol.ts`
> réexporte `protocol/index.ts`. Le test n'est pas une égalité avec l'ancien registre mais un **instantané**
> (`protocol.test.ts`) : noms des intentions, empreinte JSON Schema de chaque schéma, exports d'exécution du paquet,
> `PROTOCOL_VERSION` et chaque constante. Chaque domaine déclare aussi son entrée du catalogue (décision 12 ; tâche
> 7.3) : `ACTIVITY_NAMES`, `DISK_MODE_NAMES`, `CARD_GAMES` et ce qui en découle, et les schémas en sont tirés.

### 9. Une seule source pour les types d'un jeu
Les vues du protocole (`TdcRoundView`, `TarotDealView`, `HoldemView`, `CoincheView`) sont définies à partir des
types des moteurs (ce que voit une place), au lieu d'être recopiées : l'interface et le serveur n'ont plus besoin
de `as unknown as`. `packages/shared` dépend alors de `packages/engines` : surtout pour des types (`import type`), mais aussi pour quelques
valeurs d'exécution qu'il réexporte ou dont il dérive ses constantes (`KEY_ALPHABET`, `Holdem.STACKS`, `Holdem.EVERY`,
`Coinche.TARGETS`, `Coinche.VALUES`, `Coinche.CAPOT`, `Coinche.TRUMPS`, `Bots.LEVELS`).

### 10. Garde-fous de qualité sur tout le monorepo
- `check-source` (taille ≤ 300 lignes, exception `size-exception:` justifiée) étendu au serveur, aux paquets et à
  l'extension ; « zéro HTML texte » et « couleurs en jetons » restent propres au web.
- Prettier appliqué une fois (commit à part, sans autre changement), puis `prettier --check` dans `pnpm check`.
- ESLint : `react-hooks` (règles des hooks) pour le web ; `no-explicit-any` en erreur.
- Extension : `// @ts-check` et JSDoc, vérifiés par `tsc` (pas de build TypeScript ajouté).
- Moteurs : `tarot.ts`, `tarot-ai.ts`, `holdem.ts` découpés par responsabilité (donne, coups, décompte) ; les tests
  des moteurs et les duels de robots (`pnpm tarot:duel`…) donnent les mêmes résultats.

> **Réalisé autrement (bilan du 2026-11-27)** : la taille n'est pas dans `check-source` mais dans
> `tools/check-size.mjs`, commun à tous les paquets (décision 5) ; `check-source.mjs` reste propre au web et vérifie
> aussi les contrôles de la bibliothèque, les imports de feuilles, les éléments construits à la main et le sens des
> imports de `lib/` et `design/` (décision 13, tâche 7.1). ESLint refuse aussi `as unknown as`
> (`no-restricted-syntax`) et, pour le web, met `react-hooks/exhaustive-deps` en erreur : une valeur laissée hors des
> dépendances exprès se lit par `useEffectEvent`, appelé depuis un `useEffect` ou un écouteur (jamais un
> `useLayoutEffect` : une régression du compteur du chat l'a montré). Les règles du React Compiler
> (`eslint-plugin-react-hooks` v7) ne sont pas activées (voir Open Questions) — elles le sont, en erreur, depuis la
> tâche 9.18 (décision 19). `pnpm check` lance dans l'ordre
> `format:check`, `lint:tools`, puis `typecheck`, `lint` et `test` de chaque paquet. L'extension : `checkJs` et
> `// @ts-check` sur `src/*.js`, son lint (dont `web-ext lint`) après son build.

### 11. Vérification après chaque changement
Après chaque étape : `pnpm check` ; toute la suite e2e Playwright (deux joueurs avec la vraie extension, comptes de
test créés par la suite) contre le serveur de dev, puis, avant la fusion, contre la pile de production locale
(`E2E_STACK=1`) ; captures comparées à la référence. Jamais contre la production.

### 12. Serveur : NestJS au plein de ses moyens (reprise du 2026-11-26, utilisateur : « profiter au maximum de nestjs pour avoir un back propre »)
L'audit de reprise montre un noyau qui nomme encore les activités et un hub qui fait trop. Cible :
- **Le noyau ne nomme aucune activité ni aucun jeu.** Ce qu'il en lit (libellé, « prête », clé de points, même
  session ou non, nombre de places et réglages par défaut d'un jeu, libellé d'une manche) vient du contrat
  `Activity` / du contrat de jeu de cartes, ou d'un catalogue déclaré par chaque domaine du protocole
  (`packages/shared`) ; plus de `activityName()` dans `rooms.gateway.ts`, de `'cards'` / `'tdc'` dans le hub, de
  tables `{ tdc, tarot, holdem, coinche }` dans la table commune. Ajouter un jeu : son dossier, son domaine du
  protocole, une ligne d'inscription.
- **Inscription par Nest** : la liste `ACTIVITIES` et les jeux de la table viennent de la découverte de Nest
  (`DiscoveryService` et un décorateur) ou d'un fournisseur multiple, pas d'une liste écrite à la main ; les
  inscriptions (`table.register`, `votes.on`) se font en `onModuleInit`, jamais dans un constructeur.
- **Responsabilités séparées** : `RoomHub` n'aiguille plus que ; présence (rejoindre, partir, délai de grâce),
  hôte, crédit social et avis de la console (`LISTEN`) deviennent des services ; le crédit passe par le chat (plus
  d'insertion directe dans `messages`). `RoomRegistry` ne garde que les salons en mémoire et l'émission (membres
  et points dans leurs services). `CoreModule` est remplacé par des modules par domaine (comptes, salons, chat,
  médias, stockage, cache) aux exports explicites.
- **Pas de câblage caché** : le serveur Socket.IO, l'aiguillage d'activité, l'état du service GIF et la version
  lue dans `package.json` sont des fournisseurs injectés (plus de `io!` posé de l'extérieur, de `switcher!`, de
  `let` au niveau du module).
- **Types** : aucun `any` (réponses GIF validées par zod), colonnes `jsonb` typées (`$type`), tests du serveur
  vérifiés par `tsc` et le lint ; le noyau (registre, `IntentRunner`, une activité) testé avec `@nestjs/testing`.

> **Réalisé (bilan du 2026-11-27)** : découverte de Nest retenue (`DiscoveryService.createDecorator` :
> `@RoomActivity()`, `@TableGame()`, liste par `discovered()` en `onModuleInit`), Nest n'ayant pas de fournisseur
> multiple ; une clé en double arrête le démarrage. `RoomRegistry` ne garde que les salons en mémoire, les joueurs
> connectés et les règles enregistrées : l'émission est à `RoomEvents`, et le registre n'a plus aucun raccourci
> (tâches 6.9, 7.8). `CoreModule` a laissé place à `RoomsModule` (noyau), `RoomStoreModule`, `MessagesModule`,
> `ChatModule`, `HubModule`, `RealtimeModule`, `SocketModule`, `AccountsModule`, `MediaModule`, `StorageModule`,
> `CacheModule`, `HealthModule`, `AdminLogModule` (le journal de la console) et `ConsoleModule` (la console). Le serveur Socket.IO est `SocketServer`, la version
> `SERVER_PACKAGE`. Les tests du noyau (`test/core/`) couvrent aussi l'aiguillage d'activité, les points, les votes,
> le chargement, la présence et les minuteurs. Les réglages propres à un jeu et sa vue sont ajoutés à la table par
> augmentation de types (`CardTableSettings`, `CardGameViews`) depuis son fichier du protocole (tâche 7.3).

### 13. Interface : la bibliothèque partout, vérifiée
- Plus de `<button>`, `<input>`, `<select>`, `<textarea>` écrits à la main hors de `design/` : un composant de la
  bibliothèque (au besoin un nouveau : zone cliquable nue, champ de fichier, zone de texte), sinon une exception
  justifiée dans `source-allowlist.mjs`. Plus de classe de la bibliothèque (`btn`…) posée à la main ; les onglets
  du GIF passent par `Tabs` (l'étiquette « Score » du tiroir de la Coinche n'est pas un onglet : elle reste une
  étiquette).
- Couleurs : aussi dans les `.ts` / `.tsx` (art des activités, logo, jetons du Hold'em, disque) : un jeton ou une
  propriété nommée ; les effets canvas (`fx/`) lisent une palette nommée en un seul fichier.
- `check-source` vérifie les deux ; code mort retiré (`pop` du chat, listes inutilisées de `gif.ts`, export
  déprécié d'`emoji.ts`) ; la feuille du `?kit` rangée comme les autres.

### 14. Sens des dépendances entre paquets
`packages/engines` ne dépend d'aucun autre paquet du dépôt (`KEY_ALPHABET` y déménage ; `packages/shared` le
réexporte) ; `packages/shared` importe les moteurs (décision 9 : des types, et quelques valeurs d'exécution : `KEY_ALPHABET`, `Holdem.STACKS` / `EVERY`, `Coinche.TARGETS` / `VALUES` / `CAPOT` / `TRUMPS`, `Bots.LEVELS`) ; les applications importent les deux.
Sens unique : engines → aucun paquet ; shared → engines ; applications → shared + engines. Sans cela, la décision 9
crée un cycle entre paquets.

### 15. Ordre de la fin de la refonte
Les étapes indépendantes avancent en parallèle (une branche et un worktree `../slopesque-wt/<étape>` chacune,
fichiers disjoints) ; les fusions dans `main` se font une à une, `pnpm check` et e2e après chacune. Prettier (5.6)
et les garde-fous en erreur (5.5) viennent **après** les nettoyages qu'ils vérifient, Prettier en tout dernier
(sinon chaque branche en cours entre en conflit).

### 16. Aucun minuteur ne fait tomber le serveur (ajoutée le 2026-11-27, tâches 7.7 et 7.9)
Un coup impossible d'un robot de la Coinche levait une erreur dans un `setTimeout` : rejet non géré, arrêt du
processus et de tous les salons. Règle : le pas de tout minuteur ou promesse détachée passe par `safely`
(`rooms/safely.ts` : journalise salon et action, se tait si le salon a été supprimé entre-temps, rattrapage
facultatif) ou, pour la table de cartes, par `TableTimers` (`activities/cards/timers.ts` : regarde de nouveau à qui
c'est le tour après `RETRY_MS × n`, s'arrête après `MAX_FAILURES` échecs de suite) ; `main.ts` journalise en dernier
recours les rejets non gérés sans arrêter le processus (pas de gestionnaire `uncaughtException` : une erreur
synchrone l'arrête encore) ; la table, la présence et les votes arrêtent leurs minuteurs en `onModuleDestroy`.
*Alternative rejetée* : un `try/catch` au cas par cas dans chaque minuteur (la situation d'avant : un oubli
suffisait) ; ou laisser le processus tomber et compter sur le redémarrage (toutes les manches de tous les salons
perdues pour l'erreur d'un seul).

### 17. Une table, un service qui l'écrit (ajoutée le 2026-11-27, tâches 6.9 et 7.4)
Chaque table n'est écrite que par le service de son domaine (`messages` par `ChatService`, `rooms` par
`RoomsService`, `room_members` par `RoomMembers`…) ; les autres passent par lui (`ChatService.sendVote`, `sendPoll`,
`sendCredit`). Exceptions admises : la colonne `rules` de `rooms`, écrite par `RoomRegistry.saveRules` (les règles
d'un salon joué, gardées avec lui en mémoire) ; la console d'admin, processus à part, qui écrit directement et
l'inscrit dans `admin_log`. Le bug de `last_seen_at` (requête Drizzle jamais attendue) a montré le prix d'écritures
dispersées.
*Alternative rejetée* : un dépôt (repository) par table sous les services (une couche de plus, sans gain à cette
taille).

### 18. Une bibliothèque de composants pour toutes les activités et les applications (ajoutée le 2026-11-27)

Demande de l'utilisateur : « un fonctionnement de librairie de composant graphique dans le but de pouvoir avoir des
interfaces évolutives, propres et constantes dans l'application afin que les éléments réguliers et non uniques soient
réutilisables dans toutes les apps construites dans Slopesque ». L'audit du 2026-11-27 : les contrôles sont déjà dans
`design/` et vérifiés, mais les éléments d'affichage récurrents sont refaits par chaque fonctionnalité (15 pastilles,
6 listes de joueurs, 6 panneaux de résultats, 8 « L'hôte lance… », 4 en-têtes de scène, 5 formats de durée), les
feuilles des fonctionnalités re-stylent 61 fois des classes de la bibliothèque, 8 dépendances de style entre
fonctionnalités, ~435 espacements écrits à la main (85 % ont un jeton exact).

- **Où** : `apps/web/src/design/`, pas un paquet `packages/ui` : un seul consommateur React, le sens des imports déjà
  vérifié, une seule cascade de feuilles (`app/styles.ts`). Un paquet le jour où un second consommateur React existe.
- **Couches** : `tokens/` → `primitives/` → `composites/` → `game/` (pièces partagées par les activités et les
  applications personnelles d'APPS-001) → `features/`. Les pièces propres à la table de cartes restent dans
  `features/cards/` tant que rien d'autre n'en a besoin.
- **Conventions** : `variant`, `tone`, `size` (`xs`…`lg`), états nommés comme leur ARIA, sélection contrôlée,
  `className` seulement pour placer, apparence adaptée par des propriétés CSS documentées, aucune marge extérieure.
- **Garde-fous** : nouvelles vérifications de `check-source` d'abord en cliquet (listes générées qui ne peuvent que
  baisser), strictes à la fin.
- **Tests et preuves** : tests de comportement (Testing Library, happy-dom) ; page `?kit` complète, capturée ;
  captures des écrans comparées au pixel (pixelmatch) avant / après chaque vague.
- **Changements visibles acceptés par l'utilisateur** : erreurs d'une action hors du chat en `Toast` ;
  « Réinitialiser la partie » confirmé ; une seule façon de retirer une image ; résultats unifiés sur l'apparence des
  jeux de cartes ; valeurs impaires arrondies au jeton voisin (≤ 1 px). Tout autre écart visuel est un défaut.
- **Migration** : 5 vagues (tâches 9.x), chacune verte (`pnpm check`, e2e complets, captures).

### 19. Règles du React Compiler (ajoutée le 2026-11-27)

`eslint-plugin-react-hooks` v7 signale le code que le React Compiler ne pourrait pas optimiser sans risque : 19
signalements (6 états recopiés d'une prop par un effet — un rendu de plus, parfois une image périmée ; 11 refs lues
dans des fonctions créées au rendu ; `Date.now()` au rendu ; une fonction utilisée avant sa déclaration). Aucun bug
aujourd'hui. Décision de l'utilisateur : les corriger dans ce changement, avec la migration des fichiers concernés, puis
passer les règles de `recommended-latest` en erreur. L'activation du compilateur lui-même reste une décision à part,
après mesure.

## Risks / Trade-offs

- [Régression visuelle ou de parcours] → mêmes classes CSS, e2e à chaque commit, captures comparées.
- [Conflits entre branches parallèles] → propriété des fichiers fixée par branche ; `design/`, `app/` et le noyau
  serveur posés avant ; fusions une à une, e2e après chaque fusion.
- [Contrat d'activité trop rigide] → il ne couvre que le commun (init, vue, annulation, départ, reprise) ; le reste
  reste dans le module.
- [Performance du rendu React des tables de cartes] → composants mémoïsés par place ; animations hors React.
- [Durée] → plusieurs jours de travail ; aucune fonctionnalité nouvelle pendant ce temps, pas de release.
- [Découpage du protocole] → réexports par `protocol.ts`, test d'égalité du registre des intentions, e2e contre
  l'extension construite.
- [Formatage massif] → un commit dédié, sans autre changement, pour que l'historique reste lisible.

## Migration Plan

Pas de migration de données ni de protocole : un client et un serveur refondus parlent au même protocole que
v0.1.0 (la compatibilité avec v0.1.0 est levée depuis, le 2026-11-29 : `update-protocol-v2`). Retour arrière : `git revert` du commit fautif (chaque étape est un commit vert).

## Open Questions

- Aucune bloquante. Un écart visuel volontaire (alignement de deux composants qui différaient) est signalé à
  l'utilisateur avec sa capture avant / après.
- ~~Règles du React Compiler~~ : tranché le 2026-11-27 (décision 19), incluses dans ce changement.
- ~~Écarts trouvés au bilan du 2026-11-27~~ : corrigés par la tâche 8.3, sans exception restante. Pour mémoire : `AccountsService.update` écrit `room_members.hue` (décision 17) ; le renouvellement d'un
  code par son joueur écrit `admin_log` depuis le serveur ; les minuteurs du Demi-disque, du Sondage, du sondage du
  chat et de la Roulette ne sont pas arrêtés en `onModuleDestroy` (décision 16 ; sans effet en production, où le
  processus s'arrête après `app.close()`) ; « jamais depuis un `useLayoutEffect` » pour `useEffectEvent` n'est vérifié
  par aucun outil (le lint l'accepte).
