## ADDED Requirements

### Requirement: Sens des dépendances entre paquets
Les dépendances internes du monorepo SHALL aller dans un seul sens : `packages/engines` ne dépend d'aucun paquet du
dépôt ; `packages/shared` dépend de `packages/engines` seulement (des types pour les vues, et quelques valeurs qu'il
réexporte ou dont il tire ses constantes : `KEY_ALPHABET`, `Holdem.STACKS`, `Holdem.EVERY`, `Coinche.TARGETS`,
`Coinche.VALUES`, `Coinche.CAPOT`, `Coinche.TRUMPS`, les niveaux des robots) ; les applications (`apps/server`, `apps/web`) dépendent de `packages/shared` et de
`packages/engines` ; `apps/extension` dépend de `apps/web`, qu'elle embarque ; les tests de bout en bout dépendent des
moteurs. Aucun paquet ne MUST importer un paquet placé au-dessus de lui.

#### Scenario: Les moteurs restent au fond
- **WHEN** on lit `packages/engines/package.json` et les imports de `packages/engines/src`
- **THEN** on n'y trouve aucune dépendance ni aucun import `@slopesque/*`

#### Scenario: Un type du protocole a besoin d'un moteur
- **WHEN** une vue du protocole doit reprendre un type d'un moteur
- **THEN** `packages/shared` l'importe de `@slopesque/engines`, et `packages/engines` n'importe jamais
  `@slopesque/shared`

### Requirement: Les règles dans les moteurs, une seule source pour les types d'un jeu
Toute règle de jeu (coups permis, décompte, robots, votes, crédit social, solidité d'un code) SHALL vivre dans
`packages/engines`, en TypeScript pur, sans entrée-sortie, testée par Vitest. Ce qu'une place voit d'un jeu (mains des
autres en dos, informations cachées retirées) MUST être calculé par une fonction de vue du moteur ; la vue du
protocole (`TdcRoundView`, `TarotDealView`, `HoldemView`, `CoincheView`…) MUST être définie à partir du type que rend
ce moteur (par exemple `ReturnType<typeof Holdem.holdemView>`, et les types de ses coups et de ses réglages), jamais
recopiée. Aucune conversion forcée `as unknown as` ne MUST relier le protocole aux moteurs.

#### Scenario: Un champ ajouté à la vue d'un moteur
- **WHEN** un champ est ajouté à la vue par place d'un moteur de cartes
- **THEN** le type du protocole le porte sans autre définition à changer, et `pnpm check` signale chaque endroit du
  serveur et de l'interface qui doit le traiter

#### Scenario: Pas de main cachée dans la vue
- **WHEN** le serveur envoie l'état d'une donne à une place
- **THEN** il envoie la vue que le moteur calcule pour cette place, et seulement elle

### Requirement: Protocole rangé par domaine
`packages/shared` SHALL ranger le protocole par domaine dans `src/protocol/` : `handshake.ts`, `room.ts` (état
complet, membres, événements numérotés, choix d'activité), `chat.ts`, `disk.ts`, `poll.ts`, `wheel.ts`, `web.ts`,
`effects.ts`, `palmares.ts`, `cards/` (`card.ts`, `table.ts` et un fichier par jeu de cartes), `common.ts` (aides
internes) et `intents.ts` (le registre `intents`, qui réunit les schémas zod d'intentions de chaque domaine). Chaque
domaine porte ses types, ses constantes et ses schémas d'intentions. `protocol/index.ts` MUST réexporter les types de
chaque domaine et ses valeurs publiques, nommées une à une ; `protocol.ts` puis `index.ts` du paquet réexportent ce
point unique, et aucun import du serveur ni de l'interface ne vise un fichier de domaine.

#### Scenario: Ajouter une intention
- **WHEN** un développeur ajoute une intention à une activité
- **THEN** il l'écrit dans le fichier de son domaine et l'ajoute au registre de `intents.ts` ; le serveur et
  l'interface la trouvent par `@slopesque/shared`

### Requirement: Catalogue unique des activités et des jeux
Les noms et les listes des activités, des formats et des jeux SHALL être écrits une seule fois, dans le protocole :
`ACTIVITY_NAMES` (et `READY_ACTIVITIES`), `DISK_MODE_NAMES`, l'entrée de chaque jeu de cartes (`<JEU>_GAME` : clé, nom,
nombres de places, nom du classement) réunie dans `CARD_GAMES`, d'où viennent `CARD_GAME_NAMES`, `CARD_PLAYERS`,
`SCORE_NAMES`, `scoreKey` et `cardGameOf`. Les schémas des intentions MUST en être tirés (`activityChoice`,
`cards:players`…) ; une liste qui doit rester écrite telle que l'extension publiée la lit MUST être liée au type du
moteur par une preuve à la compilation (`same<A, B>(true)`, `protocol/common.ts`). Le serveur (libellés du chat,
notices) et l'interface (réglages, fenêtre `/activity`, commandes, palmarès, titres des tables et des règles) MUST lire
ces catalogues au lieu de recopier un nom.

#### Scenario: Renommer un jeu
- **WHEN** le nom d'un jeu change dans son entrée du protocole (`TAROT_GAME.name`)
- **THEN** les lignes du chat, les réglages, la fenêtre `/activity`, les commandes et le palmarès montrent le nouveau
  nom sans autre fichier modifié (l'instantané du protocole mis à jour, voir « Protocole sur le fil figé »)

#### Scenario: Une liste du fil qui diverge d'un moteur
- **WHEN** les coups du moteur du Hold'em changent sans que la liste de `holdem:act` change
- **THEN** `packages/shared` ne compile plus

### Requirement: Protocole sur le fil figé
Le protocole sur le fil (noms des intentions et des événements, forme des données, constantes partagées) SHALL rester
celui que lit l'extension publiée : une réorganisation du code MUST NOT le changer. `packages/shared` MUST le figer
par un test d'instantané (`src/protocol.test.ts` et `src/__snapshots__/`) : la liste triée des intentions,
l'empreinte JSON Schema de chaque schéma d'intention (`z.toJSONSchema`, en entrée), les noms exportés à l'exécution
par le paquet, et la valeur de `PROTOCOL_VERSION` et de chaque constante exportée. Un changement du fil MUST être
voulu : il met à jour l'instantané dans le même commit et suit la règle des versions (`PROTOCOL_VERSION`, version
minimale de l'extension).

#### Scenario: Un découpage qui change un schéma par mégarde
- **WHEN** une réorganisation change le JSON Schema d'une intention, une constante ou un export du paquet
- **THEN** `pnpm check` échoue sur `protocol.test.ts` et montre la différence

#### Scenario: Extension publiée après une réorganisation
- **WHEN** l'extension 0.1.0 publiée se connecte à un serveur réorganisé
- **THEN** elle rejoint, reçoit l'état et envoie ses intentions comme avant

### Requirement: Noyau des salons sans activité
Le noyau du serveur (`apps/server/src/rooms`, `apps/server/src/realtime`) SHALL ne nommer aucune activité ni aucun
jeu : il ne les connaît que par le contrat `Activity` (`rooms/activity.ts`) et par les catalogues du protocole — seule
l'activité d'un salon où rien n'est choisi, le chat (`activityOf`, `rooms/room-rules.ts`), y est nommée. L'état
d'un salon en mémoire (`RoomRt`) MUST garder l'état de chaque module dans `rt.slots.<clé>`, déclaré par le module
lui-même par augmentation de l'interface vide `RoomSlots` (`declare module '…/rooms/room-rt.js'`). De même, la table
commune des cartes (`activities/cards/`) MUST ne nommer aucun jeu ni aucun de leurs réglages : chaque jeu ajoute sa
vue (`CardGameViews`) et ses réglages (`CardTableSettings`) par augmentation, depuis son fichier du protocole, et
l'état de sa manche dans son propre emplacement.

#### Scenario: Le noyau relu
- **WHEN** on cherche dans `rooms/` et `realtime/` une clé d'activité ou de jeu (`'disk'`, `'poll'`, `'tarot'`…) ou un
  import de `activities/`
- **THEN** on n'en trouve aucun, hors l'activité par défaut d'un salon (`{ activity: 'chat' }`, `room-rules.ts`)

#### Scenario: Ajouter une activité
- **WHEN** un développeur ajoute une activité
- **THEN** il crée son domaine du protocole (avec sa clé et son nom dans le catalogue), son dossier
  `activities/<nom>/` (service, passerelle, module) et une ligne d'import dans `activities/activities.module.ts`, sans
  modifier `rooms/`, `realtime/` ni une autre activité

#### Scenario: Ajouter un jeu de cartes
- **WHEN** un développeur ajoute un jeu de cartes
- **THEN** il écrit ses règles dans `packages/engines`, son domaine `protocol/cards/<jeu>.ts` et sa ligne dans
  `CARD_GAMES`, son dossier `activities/cards/<jeu>/` et une ligne d'import dans `activities.module.ts`, sans modifier
  le noyau, la table commune ni `CardsActivity`

### Requirement: Activités et jeux inscrits par la découverte de Nest
Une activité SHALL être un fournisseur Nest marqué `@RoomActivity()` qui implémente `Activity` (`key`, `label`,
`view` ; au besoin `ready`, `session`, `init`, `restore`, `forget`, `cancel`, `choose`, `chosen`, `reset`, `left`) ;
un jeu de cartes, un fournisseur marqué `@TableGame()` qui implémente `CardGame` (`activities/cards/table.ts`). Le
noyau (`Activities`) et la table (`CardsTable`) MUST les lister par la découverte de Nest (`DiscoveryService`) dans
leur `onModuleInit`, rangés dans l'ordre du protocole : il n'existe aucune liste écrite à la main, importer le module
est la seule inscription. Deux fournisseurs pour la même clé MUST arrêter le démarrage avec un message clair. Une
inscription auprès d'un service du noyau (`votes.on`…) MUST se faire en `onModuleInit`, jamais dans un constructeur.

#### Scenario: Module d'activité retiré
- **WHEN** le module d'une activité est retiré de `ActivitiesModule`
- **THEN** le serveur démarre sans elle et le noyau ne la connaît plus, sans autre changement

#### Scenario: Deux activités pour une clé
- **WHEN** deux fournisseurs marqués `@RoomActivity()` déclarent la même `key`
- **THEN** le serveur refuse de démarrer avec « Two activities play « <clé> ». »

#### Scenario: Changement d'activité
- **WHEN** l'hôte change d'activité pendant une manche
- **THEN** chaque activité dit elle-même, par son `cancel`, ce qui est annulé ou continue ailleurs (un sondage ouvert
  continue dans le chat), et le chat le dit dans l'ordre des activités du protocole

### Requirement: Un module Nest par domaine
Le serveur SHALL être fait de modules Nest par domaine, chacun avec des `exports` explicites, sans `forwardRef` ni
cycle : configuration et base (globaux), comptes, médias, stockage, cache, santé, serveur Socket.IO (`SocketModule`),
temps réel (`RealtimeModule` : `IntentRunner`, version du serveur, noyau réexporté), noyau des salons
(`RoomsModule`), lignes des salons (`RoomStoreModule`), messages (`MessagesModule`, sous le noyau), chat joué
(`ChatModule`), moyeu (`HubModule`), et un module par activité et par jeu de cartes, réunis par `ActivitiesModule`.
Les modules d'activité MUST dépendre du noyau (`RealtimeModule`, `RoomsModule` et ses services), jamais du moyeu
(`HubModule`, `RoomHub`). `RoomHub` MUST n'aiguiller que l'entrée dans un salon ; présence, hôte, crédit social, état
complet, avis de la console, aiguillage d'activité, classements et votes sont des services séparés. Chaque module qui
reçoit des intentions MUST avoir sa propre passerelle (`@WebSocketGateway()`), dont chaque `@SubscribeMessage` passe par
l'`IntentRunner` commun (validation zod par le registre `intents`, accusé `{ ok, value | error }`, limites de débit).
Rien ne MUST être câblé de l'extérieur : le serveur Socket.IO (`SocketServer`, posé une fois par
`ConnectionGateway.afterInit`), la version lue dans `package.json` (`SERVER_PACKAGE`) et l'état des services externes
sont des fournisseurs injectés, sans variable mutable au niveau d'un module du serveur.

#### Scenario: Une activité a besoin du chat
- **WHEN** une activité doit écrire une ligne dans le chat ou émettre un événement
- **THEN** elle injecte `RoomVoice` ou `RoomEvents` du noyau, et son module n'importe pas `HubModule`

#### Scenario: Intention invalide
- **WHEN** un client envoie une intention dont le corps ne passe pas son schéma zod
- **THEN** la passerelle répond `{ ok: false, error: 'Demande invalide.' }` par l'`IntentRunner`, sans lancer le
  traitement

### Requirement: Une table, un service qui l'écrit
Dans le serveur en marche, chaque table de `db/schema.ts` SHALL n'être écrite (insertion, mise à jour, suppression)
que par le service de son domaine : `accounts`, `account_names` et `retired_codes` par `AccountsService` ; `rooms` par
`RoomsService`, sauf sa colonne `rules` (les règles d'un salon joué) par `RoomRegistry.saveRules` ; `room_members`
par `RoomMembers` (points, crédit, photo, couleur, présence) ; `messages` et `reactions` par `ChatService` (aussi les
lignes des votes, du sondage continué dans le chat et du crédit social) ; `stickers` et `custom_emoji` par
`RoomLibrary` ; `media` par `MediaService` ; `trump_art` par `TarotOptions` ; `palmares` par `Palmares` ;
`admin_log` par `AdminLog` (le renouvellement d'un code par son joueur, chaque commande de la console). Les autres
services MUST passer par eux. La console d'admin (`admin.ts`, un processus à part qui ne joue aucun salon) MAY écrire
directement ; chacune de ses commandes est inscrite dans `admin_log`, et le serveur en marche l'apprend par ses avis
(`LISTEN`, `AdminNotices`).

#### Scenario: Un vote écrit son message
- **WHEN** un vote est lancé, mis à jour ou annulé dans le chat
- **THEN** sa ligne de `messages` est écrite par `ChatService` (`sendVote`, `updateVote`, `cancelOpenVotes`), pas par
  `Votes`

#### Scenario: Recherche des écrivains d'une table
- **WHEN** on cherche dans `apps/server/src` (hors `admin/` et `admin.ts`) les `insert(`, `update(` et `delete(` d'une
  table
- **THEN** on ne les trouve que dans le service nommé ci-dessus pour cette table

### Requirement: Minuteurs sûrs
Aucun minuteur ni aucune promesse détachée du serveur ne SHALL laisser échapper un rejet : un rejet non géré
arrêterait le processus et tous les salons. Le pas d'un minuteur d'un salon MUST passer par `safely`
(`rooms/safely.ts`) — ou, pour la table de cartes, par `TableTimers` (`activities/cards/timers.ts`) — qui journalise
l'échec (salon, action), passe sous silence un salon supprimé entre-temps et lance au besoin un rattrapage qui laisse
l'état du salon cohérent. Après un échec, la table de cartes MUST regarder de nouveau à qui c'est le tour, et
s'arrêter après `MAX_FAILURES` échecs de suite (un coup d'un joueur ou « Distribuer » la relance). `main.ts` MUST
journaliser en dernier recours tout rejet non géré, sans arrêter le processus. À l'arrêt du serveur, les minuteurs
par salon MUST être arrêtés (`onModuleDestroy`) avant la fermeture de la base.

#### Scenario: Un robot joue un coup impossible
- **WHEN** le pas d'un robot lève une erreur dans son minuteur
- **THEN** le journal dit le salon, le jeu et l'échec, le serveur continue, et la table regarde de nouveau à qui c'est
  le tour

#### Scenario: Salon supprimé pendant un minuteur
- **WHEN** la console supprime un salon dont un minuteur (tirage de la Roulette, fin d'un sondage) arrive à son terme
- **THEN** le pas s'arrête, sans erreur dans le journal ni rejet non géré

### Requirement: Couches de l'interface
`apps/web/src` SHALL être rangé en couches : `app/` (la coque : `App`, en-tête, tiroirs, scène, réglages, pages
d'état, `store.ts` Zustand, `net.ts` Socket.IO, `styles.ts`), `design/` (la bibliothèque de composants et ses jetons),
`features/<fonctionnalité>/` (ses composants, sa feuille de style, sa logique pure `model.ts` testée par Vitest, ses
hooks), `lib/` (fonctions sans vue partagées : texte en segments, liens, emoji, commandes, appareil, caches,
géométrie ; sans DOM, sauf la copie de secours et l'image allégée) et `fx/` (effets plein écran sur canvas). `lib/` et
`design/` MUST n'importer rien de `features/` ni de `app/`. La logique pure (calculs, géométrie, tris, libellés) MUST
être séparée des composants et testée.

#### Scenario: Une aide de lib/ qui importe une fonctionnalité
- **WHEN** un fichier de `lib/` ou de `design/` importe un module de `features/` ou d'`app/`
- **THEN** `pnpm check` échoue (`scripts/check-source.mjs`) et nomme le fichier

### Requirement: Interface sans HTML texte ni élément construit à la main
L'interface SHALL rendre toutes ses vues par des composants React. Elle MUST NOT construire de HTML en chaîne
(`innerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`) ; le texte venant d'un joueur MUST être rendu comme
texte par React (un message passe par `RichText` : liens, emoji, codes `:rire:` et emoji du salon, en segments). Elle
MUST NOT construire d'élément à la main (`document.createElement`, `createRoot(`, `new DOMParser`) hors des exceptions
nommées de `scripts/source-allowlist.mjs` (`DOM_BUILD` : la racine de l'app, les effets de `fx/`, les vols de cartes
et de jetons, la copie de secours, les canvas, la page lue d'une intégration). Une fenêtre près de son bouton est un
`Floating` ; l'élément web du sélecteur d'emoji est pris dans la fenêtre React qui le montre.

#### Scenario: Un message avec un lien et un emoji
- **WHEN** un joueur envoie « <b>salut</b> example.com :rire: »
- **THEN** le message montre le texte « <b>salut</b> » tel quel, un lien et l'emoji, sans HTML interprété

#### Scenario: Contrôle automatique
- **WHEN** `pnpm check` tourne et qu'un fichier de `apps/web/src` contient `innerHTML`, `insertAdjacentHTML`,
  `dangerouslySetInnerHTML`, `document.createElement`, `createRoot(` ou `new DOMParser` hors des exceptions listées
- **THEN** il échoue et nomme le fichier

### Requirement: Contrôles de la bibliothèque de composants
Hors de `design/` (tests mis à part), un composant SHALL utiliser les pièces de la bibliothèque : il MUST NOT écrire
`<button>`, `<input>`, `<select>` ni `<textarea>`, ni `role="tab"` / `"tablist"`, ni poser à la main une classe racine
d'une pièce (`btn`, `icon-btn`, `field`, `tab`, `seg-group`, `chip`, `modal`, `drawer`, `timer`, `note`…). Un besoin
générique nouveau devient une pièce de `design/`, avec sa démonstration dans la page `?kit` ; une variante propre à
un jeu reste dans sa fonctionnalité.

#### Scenario: Un bouton écrit à la main
- **WHEN** un composant de `features/` contient `<button` ou `className="btn"`
- **THEN** `pnpm check` échoue (`check-source.mjs`), nomme la ligne et renvoie à la pièce de `design/`

#### Scenario: Page de démonstration
- **WHEN** l'application de développement est ouverte avec `?kit`
- **THEN** chaque pièce de la bibliothèque s'affiche, avec ses variantes, en thème clair et sombre

### Requirement: Feuilles de style et couleurs
Chaque feuille de style SHALL vivre à côté de son composant ou de sa fonctionnalité et être importée par
`app/styles.ts` seulement, la liste ordonnée de la cascade (jetons → base → `design/` → `app/` → fonctionnalités →
effets → infobulle → page `?kit`) ; aucun composant ne MUST importer sa propre feuille. Une couleur MUST être un jeton
de `design/tokens/tokens.css` ou une propriété nommée en tête de la feuille de sa fonctionnalité, en CSS comme dans un
`.ts` / `.tsx` (qui l'utilise par une classe ou `var(--…)`) ; une couleur calculée d'une teinte (`hsl(${hue} …)`) est
permise ; les couleurs des effets sur canvas vivent dans `fx/palette.ts` seulement.

#### Scenario: Une couleur en dur
- **WHEN** une règle CSS d'une fonctionnalité ou un `.tsx` contient `#e33` ou `rgb(…)` hors d'une propriété nommée
- **THEN** `pnpm check` échoue et nomme le fichier

#### Scenario: Une feuille importée par son composant
- **WHEN** un composant contient `import './x.css'`
- **THEN** `pnpm check` échoue : la feuille doit être ajoutée à `app/styles.ts`

### Requirement: Exceptions justifiées et décroissantes
Une exception aux contrôles de source de l'interface SHALL être écrite dans `apps/web/scripts/source-allowlist.mjs`,
avec le fichier qui la porte, sa raison et, pour les comptes, le nombre d'occurrences permises. La liste MUST seulement
diminuer : une exception devenue inutile (fichier disparu ou corrigé) ou un compte plus haut que l'usage réel fait
échouer le contrôle.

#### Scenario: Une exception devenue inutile
- **WHEN** le dernier `document.createElement` d'un fichier listé dans `DOM_BUILD` est retiré
- **THEN** `pnpm check` échoue tant que le fichier n'est pas retiré de la liste

### Requirement: Fichiers de taille raisonnable
Un fichier source (`.ts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.css`… : sources, tests, scripts, configuration) SHALL avoir
300 lignes au plus, dans tout le monorepo (applications, paquets, extension, tests de bout en bout, `tools/`), sauf un
commentaire `size-exception: <pourquoi>` dans ses cinq premières lignes. `tools/check-size.mjs` MUST le vérifier,
lancé par le `lint` de chaque paquet et par `pnpm lint:tools` pour `tools/`.

#### Scenario: Contrôle de taille
- **WHEN** un fichier de `apps/server/src` atteint 301 lignes sans `size-exception:`
- **THEN** `pnpm check` échoue et nomme le fichier, son nombre de lignes et la façon de corriger

### Requirement: Garde-fous de qualité automatiques
`pnpm check` SHALL vérifier tout le monorepo, dans cet ordre : le formatage Prettier (`pnpm format:check`, réglages de
`.prettierrc.json` ; ni la documentation Markdown ni les données générées), le lint de `tools/`, puis par paquet les
types (`tsc`, tests du serveur compris), le lint et les tests. Le lint de chaque paquet couvre tout son dossier
(sources, tests, scripts, configuration) avec la configuration ESLint de la racine : `@typescript-eslint/no-explicit-any`
en erreur ; `as unknown as` refusé ; pour l'interface, `react-hooks/rules-of-hooks` et `react-hooks/exhaustive-deps` en
erreur, ainsi que les règles du React Compiler de `recommended-latest` (`refs`, `purity`, `immutability`,
`set-state-in-effect`…). Une valeur qu'un effet lit sans devoir le relancer MUST passer par `useEffectEvent`, dont la fonction n'est
appelée que depuis un `useEffect` ou un écouteur qu'il pose, jamais depuis le rendu, un gestionnaire d'événement JSX ni
un `useLayoutEffect`. Une règle du lint ne MUST être désactivée que pour une ligne
(`eslint-disable-next-line <règle>`), sa raison écrite à côté. Les scripts de l'extension MUST être vérifiés par TypeScript (`// @ts-check` et JSDoc,
`checkJs`), sans étape de compilation TypeScript. La CI MUST lancer `pnpm check`.

#### Scenario: Un fichier mal formaté
- **WHEN** un fichier n'est pas formaté selon la configuration Prettier du dépôt
- **THEN** `pnpm check` échoue et le nomme

#### Scenario: Un `any` ou un `as unknown as`
- **WHEN** un fichier du serveur, d'un paquet, de l'interface, de l'extension, des e2e ou de `tools/` contient `: any`
  ou `x as unknown as T`
- **THEN** le lint échoue et nomme la ligne

#### Scenario: Une dépendance d'effet oubliée
- **WHEN** un `useEffect` de l'interface lit une valeur absente de ses dépendances, sans `useEffectEvent`
- **THEN** le lint échoue (`react-hooks/exhaustive-deps`)

#### Scenario: Une fonction d'effet appelée hors d'un effet
- **WHEN** la fonction rendue par `useEffectEvent` est appelée pendant le rendu ou passée à un `onClick`
- **THEN** le lint échoue (`react-hooks/rules-of-hooks`)

### Requirement: Tests du serveur
Les tests du serveur SHALL être de deux sortes : les tests sans base — du noyau (`apps/server/test/core/*.test.ts`)
et de la table de cartes et de ses robots (`apps/server/test/cards/*.test.ts`) —, qui montent
les fournisseurs avec `@nestjs/testing`, la base et Socket.IO simulés (registre et émission, `IntentRunner`,
découverte des activités, aiguillage d'activité, présence et grâce en temps simulé, hôte, crédit, points, votes,
chargement d'un salon, minuteurs sûrs) ; et les tests d'intégration (`apps/server/test/*.test.ts`), qui lancent le
vrai serveur construit (`dist/`) contre Postgres. Chaque suite d'intégration MUST écouter sur son propre port, décalé
par `TEST_PORT_OFFSET`, pour que deux suites tournent à la fois (deux worktrees). Les tests MUST être vérifiés par
`tsc` et par le lint comme les sources.

#### Scenario: Deux suites en parallèle
- **WHEN** deux worktrees lancent les tests du serveur en même temps, l'un avec `TEST_PORT_OFFSET=1000`
- **THEN** aucune suite n'entre en conflit de port avec l'autre

#### Scenario: Le noyau sans base
- **WHEN** les tests de `test/core/` sont lancés seuls (`vitest run test/core`) sans Postgres ni Redis
- **THEN** ils passent

### Requirement: Tests de bout en bout à deux navigateurs
La suite de bout en bout (`tests/e2e`, Playwright) SHALL faire jouer deux joueurs, chacun dans un navigateur avec la
vraie extension construite, contre le serveur construit (`dist/`) ou, avec `E2E_STACK=1`, contre la pile de
production locale ; jamais contre la production. Son port MUST être réglable (`E2E_PORT`) pour lancer plusieurs suites
à la fois. Une réorganisation de la structure du code MUST laisser `pnpm check` et toute cette suite au vert, et ses
captures (`tests/e2e/shots/`) identiques ou meilleures que la référence prise avant.

#### Scenario: Une étape de réorganisation
- **WHEN** une étape qui change la structure du code (pas une règle) est fusionnée
- **THEN** `pnpm check` et toute la suite e2e passent, contre le serveur de dev puis contre la pile locale, et les
  captures de ses écrans sont comparées à la référence
