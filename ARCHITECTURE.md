# Architecture de Slopesque

Où ranger quoi, et pourquoi. Décisions et contexte : `openspec/changes/refactor-architecture/` (refonte du
2026-11-26). Règles de jeu : `openspec/changes/define-game-concept/`.

## Vue d'ensemble

```
packages/shared    le protocole (intentions zod, événements, vues), constantes, schéma de l'environnement
packages/engines   les règles pures et testées (Demi-disque, Sondage, Roulette, cartes, robots…) : aucun I/O
packages/draw      le modèle pur du dessin (document v3 zod, opérations, niveaux, historique, géométrie, couleurs,
                   profil d'éditeur) : sans DOM ni I/O, pour l'éditeur de Dessin et, par `packages/book`, le serveur
packages/book      le modèle pur de « Ma Petite Histoire » (livre, page = un document du Dessin à 300 dpi, sons,
                   manifeste, invariants et réparation, formats et géométrie, nom de l'adresse publiée, la page
                   d'un livre, cibles de rendu, tranche et pages de garde, empreintes des images rendues, l'EPUB,
                   l'écrivain PDF) : sans DOM
packages/book-reader le moteur de lecture 3D (three 0.170.0) et le lecteur autonome d'un livre (IIFE) : sans React ;
                   le web l'importe à la demande, le serveur n'en lit que les fichiers construits (dist/)
apps/server        NestJS : salons en mémoire + Postgres, une activité = un module
apps/web           React : une fonctionnalité = un dossier, sur une bibliothèque de composants
apps/extension     MV3 : le panneau qui affiche apps/web
tests/e2e          Playwright : deux navigateurs avec la vraie extension contre le vrai serveur
```

Une règle de jeu vit dans `packages/engines` (pure, testée) ; le serveur l'applique et diffuse ; l'interface
l'affiche. Le protocole ne bouge qu'avec `packages/shared`, des deux côtés à la fois.

**Sens des dépendances** : `engines` ← `shared` ← `draw` ← `book` ← `book-reader` ← `apps/*`. `packages/engines` ne dépend d'aucun paquet du
dépôt ; `packages/shared` dépend de `packages/engines` (des types pour les vues, et quelques valeurs : `KEY_ALPHABET`, `Holdem.STACKS` / `EVERY`, `Coinche.TARGETS` / `VALUES` / `CAPOT` / `TRUMPS`, `Bots.LEVELS`, `BotNames.COUNT` / `problems`, `Proposals.RATING_MAX`, les catalogues du Sondage, de la Roulette et du Tarot) ;
`shared` expose aussi `@slopesque/shared/syntax` (la syntaxe du texte : `EMOJI_NAME`, `mapDocInlines`…, hors de l'export racine) ;
`packages/draw` dépend de `packages/shared` (les formes des cartes, `CARD_SHAPES`, pour les formats Atout et Dos),
de zod et de perfect-freehand ; les applications (`apps/*`) dépendent de `packages/shared`, de `packages/engines` et,
pour le web et le serveur, de `packages/book` et `packages/book-reader` (le web : aussi `packages/draw`, et zod ; le serveur ne
lit du lecteur que ses fichiers construits, une dépendance de développement) ; `packages/book` dépend de
`packages/draw` (le document d'une page : tout passe par son `draw-seam.ts`), de `packages/shared` et de zod, jamais
du DOM ; `packages/book-reader` de three et de `packages/book` : ses types, et pour les valeurs ses seuls sous-chemins sans zod
(`@slopesque/book/geometry`, `/reader-rules`, `/sound`, `/page-ids`). Jamais dans l'autre sens.

**Le modèle du dessin** (`packages/draw/src`, add-draw-app, add-draw-motion, add-book-app) : un fichier par sujet —
`schema.ts` / `schema/` / `types.ts` (le document v3 : notre JSON fait foi, Fabric n'en est qu'une vue ; chaque calque
porte son évolution `motion` et son épingle `pin` (le fond d'un niveau), une composition `comp` contient ses calques et
sa frise, un calque `rich` le texte riche d'un hôte, montré par son image ; `rich-text.ts` seul nomme le dialecte
« livre » de ce texte), `upgrade.ts` (`upgradeDocument` : un document v1 ou v2 lu en v3), `document.ts` (`parseDocument`, qui migre puis valide sur tout l'arbre et ne lève jamais,
`emptyDocument`), `formats.ts`, `profile.ts` (`EditorProfile`, `FULL_PROFILE` : les limites viennent toujours du
profil), `palette.ts` / `colour.ts` (les deux couleurs, nuancier, fonds : des données hors de la règle des couleurs du
web), `layers.ts` (un nouveau calque par genre), `levels/` (`tree.ts` : ce qui parcourt l'arbre — le compte des 40
calques, les blobs, les tampons, la matrice d'une composition ; `lens.ts` : la **lentille de niveau**, une composition
vue comme un document, `levelView` / `writeLevel` / `withinLevel` : toute opération s'y applique telle quelle ;
`rekey.ts` : de nouveaux `id` pour une composition copiée), `mix/` (Mixer, Combiner, Pixelliser ; ce qui varie dans le
temps **cuit** en un calque animé, `bake.ts`, « Figer en images », `freeze.ts`, une composition aplatie dans les
cellules, `comp-into-frames.ts` : en deux temps, le modèle dit quoi rendre — un `RenderJob` (`anim/render-job.ts`, la
seule forme de « rendre ceci », celle des cellules aussi), une boîte et des groupes d'images de même rendu, chacun sa
recette —, le web le rend, le modèle prend les images ; `weight.ts` estime leur poids d'avance),
`history.ts` (instantanés du document entier à partage structurel, chacun avec son niveau, bornés en pas et en octets
de blobs ; Annuler rend le niveau où aller), `geometry/` (matrices, boîtes, image contenue et « Libre », forme →
chemin, Bézier, aimantation), `ops/` (les opérations : `(doc, cible…, valeurs) → doc`, le même objet quand rien ne
change ; celles qu'une limite peut refuser rendent un `OpResult` ; `comp.ts` : « Animer ce calque » `compose`, la
lecture, la frise du parent prise en remontant `fitParentTimeline`).

Sens des dépendances du modèle : la racine (`types`, `op-result.ts` — `Refusal`, `OpResult` —, `layer-update.ts` —
`updateLayer(s)`, `replaceLayers` —, `rendered.ts` — `RenderedAsset`) et `geometry/` (les calculs purs : matrices,
boîtes, masque, ancrage d'un texte) ne dépendent de rien au-dessus ; `levels/` s'appuie sur eux ; `anim/` sur `levels/` ;
`ops/`, `mix/` et `svg/` sur le reste. Une aide partagée par plusieurs de ces dossiers va dans la racine ou `geometry/`,
jamais dans `ops/`.
L'`index.ts` du paquet n'exporte que des noms listés, ceux que le web, le serveur et les bancs importent : un nom
de plus pour un nouveau consommateur s'ajoute à sa ligne, et ce que personne n'importe n'est pas public.

**Les moteurs, ce qu'ils partagent** (`packages/engines/src`) : `deck.ts` (`Suit`, `DealMode`, `shuffle`, `cut`,
`SUIT_NAME`, `rankLabel` / `rankName` avec les rangs en plus de chaque jeu, `cardFromId`) pour tous les jeux de cartes ;
`ai-levels.ts` (`Level`, `LEVELS`, `Rng`) pour les robots. Un jeu = `<jeu>.ts` (l'entrée, ce que l'espace de noms
exporte) + `<jeu>/` (règles) ; ses robots = `<jeu>-ai.ts` (la décision) + `<jeu>-ai/` (mémoire, règles, simulation…
; le Tarot : `tarot-ai/simplest.ts`, les robots les plus simples, joués par les tests des moteurs). Exceptions d'un seul fichier, sans dossier : Trou du cul (`tdc.ts`),
`disk.ts` (exporté comme espace de noms `Disk`), `poll.ts`, `wheel.ts`, `proposals.ts`, `table.ts`. Le hasard commun : `random.ts`.

## Serveur (`apps/server/src`)

```
rooms/        le noyau des salons : il ne nomme aucune activité, aucun jeu ni le moyeu (sauf l'activité par défaut d'un
              salon, le chat : `activityOf`, `room-rules.ts`) ; `scripts/server-layers.mjs`, lancé par le `lint`, le garde
  room-registry.ts   salons en mémoire, joueurs connectés, règles enregistrées (saveRules, setLive, wasLive)
  saved-rules.ts     `RoomRules` : les clés du jsonb `rules` (activité, session, parties en cours) ; chaque module ajoute
                     la sienne par augmentation, comme `RoomSlots`
  room-events.ts     événements numérotés : à tout le salon (emit) ou à chacun ce qu'il peut voir (emitEach) ; hors
                     numérotation, `send` / `sendEach` (`effect`, `proposal`, `room-gone`, `state`) ; `roomChannel`, seule
                     source du nom du canal ; avant le démarrage du serveur Socket.IO, tout se tait (personne n'est connecté)
  admin-notice-bus.ts les avis de la console (LISTEN) : un module inscrit son avis (`ConsoleNotices`, par augmentation)
                     et son traitement (`on`, en onModuleInit) ; le noyau n'en connaît aucun d'application
  room-rules.ts      ce que disent les règles d'un salon : activité (activityOf), session (scopeOf), réservé à
                     l'hôte (requireHost) — des fonctions, sans I/O, appelées directement
  room-members.service.ts les membres (lignes en base, vue, couleur au premier passage, « Participer » — remis à
                     zéro pour tous à chaque changement d'activité : clearPlaying)
  room-voice.service.ts les lignes du salon dans le chat (say : générale, ou de la session en cours)
  scores.service.ts  les classements (points d'un jeu, « Réinitialiser la partie »)
  votes.service.ts   les votes (chaque sorte dit ce qui arrive quand il passe : votes.on, en onModuleInit ; les votes
                     laissés ouverts par un redémarrage annulés au démarrage)
  activity.ts        le contrat Activity et son décorateur @RoomActivity() (`refuse` : un choix qu'il refuse, comme
                     moins de places que de joueurs assis)
  activities.service.ts les activités, trouvées par la découverte de Nest (ordre : celui du protocole)
  activity-switch.service.ts choisir l'activité (/activity : l'hôte tout de suite, sinon un vote) et en changer
                     (annuler, préparer, nouvelle session), aussi pour une activité
  room-rt.ts         RoomRt et ses emplacements typés (RoomSlots)
  hub/ — le moyeu (HubModule), au-dessus du noyau, sans aucune activité : le noyau ne l'importe pas
    room-hub.service.ts n'aiguille que l'entrée dans un salon : trouvé par sa clé, chargé, rejoint, son état complet
    room-loader.service.ts charger un salon (une seule fois pour les joueurs qui arrivent ensemble ; partie perdue)
    presence.service.ts rejoindre, partir, grâce de 15 s (à son terme : `RoomMembers.seen` écrit `last_seen_at`), profil changé
    room-host.service.ts l'hôte : le premier joueur, donné, ou pris avec /hote (sans vote)
    social-credit.service.ts /credit-social (sa ligne écrite par MessageStore.sendCredit)
    room-state.service.ts l'état complet (RoomState) d'un joueur
    admin-notices.service.ts les avis de la console propres au noyau (salon supprimé, code remplacé, message retiré,
                     membres changés : l'état complet de chaque joueur, `resync`)
    rooms.gateway.ts   les intentions des salons, chacune droit à son service
activities/   une activité = un module : son Activity (<nom>.service.ts ; chat/ et cards/ : <nom>.activity.ts) + au
              besoin <nom>.gateway.ts (ses intentions ; le chat n'en a pas : ses intentions sont dans chat/)
  chat/ disk/ wheel/           les activités (chat/ : le salon sans autre activité, son seul nom)
  effects/ palmares/ poll/     des modules, pas des activités : personne ne les choisit, aucune manche à annuler ;
              poll/ : les sondages du chat (`ChatPolls`, add-poll-app : `poll:post` de n'importe quel joueur, gardés
              par message, réarmés au démarrage du serveur, une vue par joueur par `emitEach` et
              `MessageStore.views(rows, moi)` : `poll-view.ts`, la vue d'un sondage par lecteur, dite au magasin des
              messages pour la sorte `poll`) et `PollDrafts` (la construction d'un sondage) ; plus d'activité Sondage
              (remove-poll-activity)
  richtext/   les documents du Texte riche (add-richtext-app) : `doc:post`, `doc:start-edit`, `doc:edit` (`ChatDocs`) ;
              `DocPrep` : la préparation d'un document (limites, liens, images de l'usage de l'hôte, stickers,
              mentions relabellisées, `@everyone` / `@activity` si l'hôte les permet), partagée avec proposals/
  proposals/  les Propositions (add-proposals-app), un module sans activité : `proposal:*` (`ProposalsService`), la
              règle 4 par `Proposals.ratingOf` sur chaque vue (l'export seul porte toutes les moyennes), la fenêtre de
              `message-edit.ts`, la ligne du chat (un message `proposal` de l'auteur, ses mentions), l'évènement non
              numéroté `proposal` fait pour chaque joueur (`RoomEvents.sendEach`) ; proposal-store.ts (les tables,
              `removeProposal` partagé avec la console), proposal-views.ts (carte, vue entière, ligne CSV, ligne du chat)
  cards/      la table commune (places, robots, rythme, exclusion) + tdc/ tarot/ holdem/ coinche/ (chacun ses options) ;
              seating.ts : qui s'assied (`TableSeating` : sa place d'abord, la file d'attente d'une table pleine
              assise à la donne suivante — jamais au Hold'em —, un autre nombre de places par `Table.resize`, tout
              libéré au changement d'activité) ; look.service.ts : l'apparence des cartes et les noms des robots
              choisis par l'hôte (`settings.look`) : aussitôt avant la première donne, sinon figés jusqu'à la
              distribution suivante, résultats compris (`CardsTable.dealt` ; un autre jeu de noms renomme les robots)
decks/        les paquets de cartes des joueurs (add-decks-app : jeux d'atouts, dos et noms de robots — `BotNames` des
              moteurs —, dix créations au plus par compte ;
              `RoomDecks` : les créations des membres d'un salon, un créateur qui part ou une création supprimée →
              Classique à la donne suivante)
books/        Ma Petite Histoire, les livres publiés (add-book-app) : l'hôte des livres choisi par `Host`
              (`books-host.ts`, monté avant Nest dans `main.ts` : sur cet hôte seulement ses chemins, ni API, ni
              images, ni socket ; ses en-têtes `book-headers.ts`, ses propres pages `book-site.ts`), `book:*`
              (`books.gateway.ts`, `books.service.ts` : droits, quotas, nom), l'envoi en HTTP par ticket
              (`book-tickets.ts`, `book-upload.controller.ts`, son corps lu avant Nest par `upload-body.ts`,
              `book-uploads.ts` : manifeste, fichiers un par requête jugés par leurs octets — `book-bytes.ts` —,
              `commit`), les lignes et les fichiers (`book-store.ts`, `book-files.ts`, `BookStoreModule`, aussi pour la
              console et la rétention), le lecteur lu une fois (`book-reader.ts`, la seule couture vers
              `@slopesque/book-reader` : ses fichiers construits, ou `BOOKS_READER_DIR`), le livre d'accueil
              (`home-book.ts`, `apps/server/home-book/` à côté de `dist/`), l'aperçu Open Graph et la vignette de la
              couverture (`og-image.ts`), la carte d'un livre dans le chat (`book-cards.ts`, `book:send` : le serveur
              écrit ses données), ce que Slopesque montre d'un livre qui le suit (`book-follow.ts` : aperçus et cartes,
              par les avis de la console aux salons ouverts, `book-follow-live.ts`), le
              ménage (`book-sweep.ts`, par la rétention : un compartiment des livres par base), l'état
              (`books-status.ts`, `/api/health`)
messages/     le magasin des messages en base, sous le noyau : `MessageStore` (écrire, lire par pages, purger),
              `message-views.ts` et `view-batch.ts` (la vue d'un message : `messageView` recopie champ par champ le `data` de
              chaque sorte, typé par `MessageData` de `db/tables/message-data.ts` ; la vue, `MessageView` de
              `@slopesque/shared`, est une union par sorte : `kind` donne le type de `data`, `MessageDataOf`),
              `kind-views.ts` (ce qu'une sorte montre de son `data` à chaque lecteur : dit par le module qui la possède,
              `MessageStore.showKind` ; une sorte que personne n'a dite n'en montre rien), `rewritten.ts`,
              `delete-lines.ts` (retirer des lignes, aussi dans la transaction d'une proposition) ; il ne nomme ni le
              chat, ni une activité, ni le hub (`scripts/server-layers.mjs`)
chat/         le chat joué, au-dessus du noyau (`chat.module.ts` : intentions, images, stickers, emoji, photo, aperçus
              de liens)
realtime/     connexion (handshake, hello), IntentRunner (validation zod, accusé { ok, value | error }, débit : la
              clé de `LIMITS` et la phrase sont celles de l'appelant), SocketServer (le serveur Socket.IO, injecté ;
              fin des connexions d'un compte), `socket-types.ts` (`AppServer` / `AppSocket` / `SocketData`, typés par
              `ServerEvents` de `packages/shared`), `clientIp` (l'adresse derrière le proxy) et `answer` (la réponse
              des routes HTTP), SERVER_PACKAGE (la version, lue une fois au démarrage)
accounts/ media/ cache/ storage/ health/   un module par domaine (service, contrôleur HTTP, exports explicites) ;
              media/ : decode.ts (le format lu dans les octets — `sniffImage` de @slopesque/shared —, HEIC par
              libheif-js, BMP par bmp-ts), convert.ts (la boucle qualité puis taille), formats.ts (les usages, les
              deux tailles du chat, les bornes de pixels), semaphore.ts (deux conversions à la fois, les autres
              attendent leur tour), download.ts (WebP, PNG, GIF) ; banc d'essai : scripts/bench-images.mjs
upkeep/       les tâches de fond du serveur, jamais de la console : `Upkeep` (au démarrage, RustFS contrôlé — ses
              compartiments créés s'ils manquent — puis sa place surveillée ; la rétention au démarrage et toutes les
              heures) ; `Retention` (`RetentionModule`, sans minuteur, aussi celui de `purge:run`) : messages de plus
              de 30 jours, puis propositions, puis images que plus rien n'utilise, puis livres publiés arrivés à leur
              fin et fichiers de livres sans livre, dans cet ordre
unread/       POST /api/unread : le compte de la bulle de l'icône de l'extension, panneau fermé (add-unread-badge)
admin/        les commandes de la console (admin.ts) : salons, comptes, modération (dont les propositions), livres
              publiés (`books:*`), exploitation ; une commande = `{ usage, help, run }`, l'aide en est faite
external/     `ExternalModule` : les services lus à l'extérieur pour le chat — GIF (`GifService`), aperçus de liens
              (`PreviewService`, `page-meta.ts` : les balises d'une page, pures) et la page du lecteur YouTube
              (/embed/youtube/:id) ; `safeFetch` (la seule requête sortante d'un joueur : http(s), une adresse interne
              refusée à la connexion même, `private-ip.ts`, trois redirections, 3 s, un plafond d'octets)
db/ config/   Postgres (`db/schema.ts` : l'index des tables de `db/tables/`, `core.ts` puis un fichier par
                        module, qui importe `core.ts` et jamais l'inverse) et configuration (modules globaux)
console.module.ts   ce qu'utilise la console d'admin (admin.ts) : comptes, lignes des salons, messages, images,
                    livres publiés, rétention… ; aucun module n'y lance de tâche de fond (`UpkeepModule` n'est importé que par AppModule)
```

**Les modules** (un par domaine, `exports` explicites, aucun `forwardRef`, aucun cycle) :

```
AppModule      Config, Db (globaux), Health, Accounts, Media, Decks, Books, Socket, Realtime, Hub, Activities, Unread, Upkeep
               + ConnectionGateway, AccountsGateway (ils touchent aux salons joués ; la seconde lit `RoomDecks`)
HubModule      RoomStore, Messages, Socket, Realtime, Chat
DecksModule    Media, Realtime
BooksModule    BookStore, Storage, Cache, Realtime (+ BookUploadController ; exporte BooksHost, BookUploads : main.ts les
               monte avant Nest)
BookStoreModule Storage (la configuration des livres, le lecteur, les lignes, les fichiers, le ménage, l'état)
HealthModule   Cache, Storage, BookStore
ChatModule     Messages, Media, Accounts, Cache, Realtime, External
ExternalModule Cache, Media
RealtimeModule Cache, Rooms (réexporté : le module d'une passerelle n'importe que lui)
RoomsModule    Messages, Media, Discovery, Socket
MessagesModule Media, RoomStore
MediaModule    Storage, Cache (+ `UploadBody` : le corps de POST /api/media)
AccountsModule Cache, AdminLog
UpkeepModule   Storage, Retention (les tâches de fond du serveur ; jamais importé par la console)
RetentionModule Messages, Media, BookStore (la passe de purge, sans minuterie : `purge:run` et Upkeep)
UnreadModule   Accounts, Cache
RoomStoreModule, CacheModule, StorageModule, SocketModule, AdminLogModule : aucun
ConsoleModule  Config, Db, Cache, Storage, Media, Accounts, Messages, RoomStore, BookStore, Retention (la console ne joue
               aucun salon)
```

Le noyau (`RoomsModule`) ne dépend ni du chat joué, ni du moyeu, ni d'une activité ; `RoomRegistry` ne dépend ni de
`MessageStore` ni de `MediaService` : les membres, les lignes et les points sont leurs services, et l'émission est
`RoomEvents`, sous eux tous. Les activités et les jeux de cartes injectent ces services (et `RoomEvents` pour
émettre) et appellent les fonctions de `room-rules.ts` ; le registre n'a aucun raccourci.
Les messages sont écrits par `MessageStore` (le vote — `sendVote`, `updateVote`, `cancelOpenVotes` —, les sondages du
chat — `sendPoll`, `updatePoll` —, le crédit social — `sendCredit` — y passent) et réécrits par `ChatRewrites` (la
bibliothèque du salon : un emoji renommé, un sticker supprimé) ; les Propositions retirent leur ligne
(`proposal-store.ts`). De même, chaque table est écrite par son service : `rooms` par `RoomStore` (`touch`, `setHost`)
et `RoomRegistry.saveRules` (les règles, typées par `RoomRules`, y compris au changement d'activité), `room_members`
par `RoomMembers` (points, crédit, photo, présence). Seule la console d'admin (CLI) écrit directement. Les minuteurs par salon (grâce de
présence, fin d'un vote) sont arrêtés à l'arrêt du serveur (`onModuleDestroy`).
**Règle des minuteurs** : aucun minuteur ni aucune promesse détachée ne laisse échapper un rejet (il arrêterait le serveur
et tous les salons) ; leur pas passe par `safely` (`rooms/safely.ts` ; `TableTimers` pour les cartes), qui journalise
l'échec (salon, action) et passe sous silence un salon supprimé entre-temps, et `main.ts` journalise en dernier recours
les rejets non gérés sans arrêter le processus.

**Le contrat d'activité** (`rooms/activity.ts`) : `key` (l'activité qu'il joue), `label` (son nom et son format, pour le chat : « Tarot à 5 »),
`ready` (ce format peut-il être choisi), `session` (deux choix de l'activité dont la session diffère sont un changement
d'activité : le jeu de cartes), `init` (son état depuis les règles enregistrées), `restore` / `forget` (après un
redémarrage : ce qui est perdu), `view` (sa part de l'état complet), `cancel` (au changement d'activité : ce qui est
annulé, dit dans le chat), `choose` / `chosen`, `reset`, `left`. Chaque activité garde
son état dans `rt.slots.<clé>`, déclaré par son propre module (`declare module '../../rooms/room-rt.js'`), et ce qu'il
enregistre dans les règles du salon sous sa clé de `RoomRules` (`declare module '../../rooms/saved-rules.js'`). Ce que le
noyau sait d'autre vient des catalogues du protocole (`packages/shared`) : `ACTIVITY_NAMES`,
`scoreKey` / `SCORE_NAMES`, `CARD_GAMES` / `CARD_GAME_NAMES` / `CARD_PLAYERS`, `cardGameOf`, chacun construit à partir
de ce que déclare chaque domaine. L'interface lit les mêmes noms (réglages, fenêtre /activity, commandes, palmarès) :
un nom d'activité, de jeu ou de mode du Demi-disque (`DISK_MODE_NAMES`) ne s'écrit qu'une fois. Les schémas des
intentions en sont tirés (`activityChoice` : les clés d'`ACTIVITY_NAMES` et de `DISK_MODE_NAMES`, `players` depuis
les places de chaque jeu de `CARD_GAMES` ; `cards:set-player-count` depuis les places de `CARD_GAMES` ; `coinche:bid` depuis les valeurs et atouts
des moteurs), sans changer leur JSON (les empreintes de `protocol.test.ts`) ; une liste qui doit rester écrite telle
que la version publiée la lit est liée à son type par une preuve à la compilation (`same<A, B>(true)`,
`protocol/common.ts` : `holdem:act` et les coups des moteurs, `coinche:bid` et `Coinche.Say`, les modes du Demi-disque).

**Le contrat d'un jeu de cartes** (`activities/cards/table.ts`, `CardGame<M>`, `M` : son coup selon ses règles ;
openspec `refactor-card-rounds`) : ses mots (`key`, `name`, `round` — ce qu'un changement ou un redémarrage annule —,
`nextRound`, `busy` — le refus de « Distribuer » pendant une manche —, `seatsRule`), `defaultPlayers`,
`defaultSettings` (ses réglages propres tant que l'hôte n'a pas choisi, fusionnés à la création de la table),
`noWaiting` (on n'y attend jamais une place : le Hold'em), `classicDeal` (il se distribue « à l'ancienne » :
`cards:set-deal-mode` le concerne), `countsEachDeal` (chaque donne comptée et créditée de nouveau : la Coinche) ; l'état de
sa manche (`init`, `restore`, `clear`, `state` — l'objet de la manche sur la table, jouée ou ses résultats montrés, le
même de sa donne à sa fin —, `inRound`, `turn`, `view`, `out`) ; et ses règles à chaque étape du déroulé, que la
table mène pour tous les jeux.

**Le déroulé d'une manche** (`activities/cards/rounds.ts`, `TableRounds`, `CardsTable.rounds`), le même pour chaque
jeu : « Distribuer » (`CardsTable.deal` : refus pendant une manche par `busy`, sauf une partie de plusieurs donnes
arrêtée entre deux — une manche en cours sans place qui a la main —, qui reprend à la donne suivante ; sinon la table
préparée, `dealing`, le crédit de chaque place, `start` du jeu, `setLive`, l'entrée dans l'activité Cartes, les lignes
d'ouverture), la donne suivante (`nextDeal` du jeu), le coup d'un joueur (`CardsTable.move` pour `cards:play` /
`cards:pass` par `cardMove`, `CardsTable.play` pour les intentions d'un jeu : assis, son tour, puis `play` du jeu, ou
`refused`), le coup d'un robot (`decide`, puis `play` ; refusé : `firstLegal`, le premier coup permis des moteurs, dit
dans le journal), et après chaque pas (`CardsTable.after`) : `next` lu aussitôt (la place attendue et la pause d'un
robot, ou la donne suivante, ou une nouvelle manche), l'horloge du tour (elle repart après chaque coup), `progress`
(ce que le chat dit en cours de partie), `count` (le compte dû, fait une fois : points et Palmarès au dernier joueur
de chaque place, lignes, puis les places des joueurs partis données aux robots, dites), le pas suivant par les
minuteurs de la table (`timers.ts`). Un jeu ne prépare pas la table, ne crédite pas, ne paie pas, ne programme pas de
robot : il ne dépend que de `CardsTable` (et de `RoomVoice` pour ses propres lignes).

Les places sont à `CardsTable.seating` (`TableSeating` : s'asseoir, attendre, changer le nombre de places, tout libérer). La
table commune ne nomme aucun jeu ni aucun de leurs réglages : elle garde le nombre de places de chaque jeu et le niveau
des robots (`BotLevel`, `CardsTable.botLevel`), et range avec eux les réglages propres à un jeu sans les lire
(`CardsTable.saveSettings`). Les options d'un seul jeu sont à son module (le Tarot : `tarot/options.service.ts`, plis
visibles ; la Coinche : son décompte `next` ; l'habillage des cartes — atouts, dos, noms des robots — est à
`look.service.ts`, commun à tous les jeux), ajoutées à la vue de la table par sa `view`.

**Inscription par Nest** : une activité est un fournisseur marqué `@RoomActivity()`, un jeu de cartes `@TableGame()` ;
la découverte de Nest (`DiscoveryService`) les liste en `onModuleInit` (`Activities`, `CardsTable`) — pas de liste
écrite à la main, pas d'inscription dans un constructeur. Importer le module suffit.

**Ajouter une activité** : un dossier `activities/<nom>/` avec son service (`@RoomActivity()`, `implements Activity`),
sa passerelle (`@WebSocketGateway()` + `@SubscribeMessage` via `IntentRunner.inRoom`) et son module ; son domaine du
protocole (`packages/shared/src/protocol/<nom>.ts` : vue, intentions, ajouté à `intents.ts` et `index.ts`, et sa clé
dans `activityChoice`, son nom dans `ACTIVITY_NAMES`) ; une ligne d'import dans `activities/activities.module.ts`.
Son interface : « Ajouter une activité (interface) » plus bas.

**Ajouter un jeu de cartes** :

1. ses règles dans `packages/engines` (pures, testées) ;
2. son domaine du protocole, `packages/shared/src/protocol/cards/<jeu>.ts` : sa vue, son entrée `<JEU>_GAME`
   (`key`, `name`, `players`, `score` : le nom de son classement), sa vue ajoutée à la table
   (`declare module './table.js' { interface CardGameViews { <jeu>: … } }`), ses intentions ; puis une ligne dans
   `CARD_GAMES` (`cards/table.ts`), et comme tout domaine, dans `intents.ts` et `index.ts` ; s'il a ses propres
   réglages (voir plus bas), il les déclare là aussi ;
3. son premier coup permis dans `packages/engines` (`<Jeu>.firstLegal(état, place)`, testé : le secours d'un robot)
   et des règles qui refusent un coup impossible (`false`) sans jamais lever d'erreur ;
4. son dossier `apps/server/src/activities/cards/<jeu>/` : `<jeu>.service.ts` (`@TableGame()`,
   `implements CardGame<Coup>`, son seul constructeur : `CardsTable`, et `RoomVoice` s'il dit ses propres lignes) —
   ses mots, ses places par défaut, son état dans `rt.slots.<jeu>`, et ses crochets : `start` (sa manche sur les
   places prêtes, ses lignes d'ouverture), `nextDeal` s'il joue plusieurs donnes par manche, `play` (le coup par ses
   règles, puis ses lignes et sa pause), `refused`, `cardMove`, `decide` (son robot, sur la vue de sa place),
   `firstLegal`, `next` (la place attendue et la pause de ses robots, lues dans `@slopesque/shared/pacing`, ou sa
   donne suivante), `progress` au besoin, `count` (son compte : chaque place, ses points, son entrée au Palmarès, ses
   lignes) —, `<jeu>.gateway.ts` (ses intentions, qui appellent `this.table.play(rt, me, this, place => coup)`),
   `<jeu>.module.ts` (imports : `RealtimeModule`, `CardsModule`) ;
5. une ligne : son module importé dans `activities/activities.module.ts`.

Ni le noyau (`rooms/`, `realtime/`), ni la table commune et son déroulé (`table.service.ts`, `rounds.ts`), ni
`CardsActivity` ne changent ; le jeu s'ajoute à la liste de `test/cards/rounds.test.ts` (le déroulé, éprouvé une fois
par jeu). Son interface :
« Ajouter un jeu de cartes (interface) » plus bas.

**Un jeu avec ses propres réglages** (le Hold'em : ses règles ; la Coinche : son objectif) :

1. dans son domaine du protocole, le réglage ajouté à ceux de la table, et au besoin un champ envoyé avec la table
   quel que soit le jeu joué :
   `declare module './table.js' { interface CardTableSettings { <réglage>: … } interface CardsTableView { … } }` ;
   son intention pour le changer (`<jeu>:<réglage>`, réservée à l'hôte) ;
2. son service le lit (`rt.slots.cards.settings.<réglage>`, toujours présent : le défaut est celui de
   `CardGame.defaultSettings`, fusionné à la création de la table avec ce que l'hôte avait enregistré — lu par
   `readSavedCards`, champ par champ —, jamais par un `??`) et l'écrit
   (`requireHost`, puis `this.table.saveSettings(rt, { <réglage>: … })` : gardé dans les règles du salon avec les
   autres, envoyé tel quel dans `settings`) ; un champ de la vue, il le renvoie depuis sa `view` (la Coinche : `next`,
   null hors de son jeu) ;
3. un jeu qui se distribue « à l'ancienne » déclare `dealMode: DealMode` dans `CardTableSettings` et
   `classicDeal = true` dans son service, et lit `settings.dealMode` à chaque donne.

La table commune et son protocole (`cards/table.ts`) ne changent pas : ils ne connaissent que les places, le niveau
des robots et `CardTableSettings`.

Dépendances : les activités dépendent du noyau (`RoomRegistry`, `RoomMembers`, `RoomVoice`, `Scores`, `Votes`,
`ActivitySwitch`), jamais du moyeu (`HubModule`) ; le
noyau ne connaît les activités que par la découverte, sans importer leurs classes (pas de cycle). Une activité qui
lance une manche depuis une autre activité (« Distribuer » depuis le chat) passe par `ActivitySwitch.enter()` (les
cartes : le déroulé de la table, pour chaque jeu). Le
serveur Socket.IO s'obtient par `SocketServer` (posé une fois par `ConnectionGateway.afterInit` ; une erreur claire
avant).

**Tests du serveur** : deux projets Vitest (`vitest.config.ts`). `integration` (`test/*.test.ts`, un fichier après
l'autre, 30 s par test et par crochet) lance le vrai serveur (`dist/`) contre Postgres et Redis — les leurs, jamais
ceux du développement (`test/support/services.ts` : la base de `DATABASE_URL` suffixée de `_test`, créée et migrée par
`support/global-setup.ts` ; la base Redis `TEST_REDIS_DB`, sinon celle de `REDIS_URL` si elle n'est pas 0, sinon 1 ;
un test ne lit jamais `loadEnv()` lui-même, `test/core/test-services.test.ts` le vérifie) —, par `test/support/server.ts`,
le harnais unique : `startServer({ env })` sur un port libre (la santé est exigée, `stop()` attend la fin du
processus, `restart()`), `room()` (un salon inséré en base, comme le fait `rooms:create`, sans démarrer la console ;
`admin(...)` quand la console est l'objet du test), `player({ name, join, code, ip })` (un code de `newCode()`, toujours
accepté par le serveur), `ask`, `waitFor` et `nextEvent` bornés (`ACK_MS`, `EVENT_MS`) qui échouent en disant ce
qu'ils attendaient, `dial` / `greeted` / `refusal` qui rejettent avec la raison du refus ; `support/media.ts`,
`richtext.ts`, `proposals.ts` s'appuient dessus. Un test d'intégration qui fait plus (manches entières, grosses
images) fixe son délai avec sa raison. Sans Postgres joignable (lu de `DATABASE_URL`), ces tests sont sautés avec un
avertissement, et en CI (`CI` défini) c'est une erreur (`support/global-setup.ts`). Le projet `unit`
(`test/core/*.test.ts`, `test/cards/*.test.ts` et les fichiers purs, en parallèle) ; `test/core/*.test.ts`
montent les fournisseurs du noyau avec `@nestjs/testing`, la base et Socket.IO simulés (registre et émission,
`IntentRunner`, découverte des activités, aiguillage d'activité, présence et grâce en temps simulé, hôte, crédit,
points, votes, chargement d'un salon, minuteurs sûrs) ; `test/cards/*.test.ts` de même pour la table de cartes et ses
robots (minuteurs, coups refusés). Turbo lance `@slopesque/server#test` après les tests de `web`, `engines` et `draw`
(les attentes en temps réel du serveur ne partagent pas le processeur avec eux).

## Interface (`apps/web/src`)

```
app/        la coque : App (état partagé de la coque), Header, LeftDrawer, Stage, hooks, store (zustand : actions
            nommées ; `set` reste à la coque et au lecteur), room-events.ts (`applyRoomEvent`, réducteur pur et exhaustif
            des évènements du salon), session.ts (sélecteurs atomiques du salon : `useInRoom`, `useRoomKey`…),
            activity.ts (le contrat d'une activité, `ActivityDef`) et activities.ts (le registre `ACTIVITIES`),
            presence.ts (caché 30 s, déconnexion), site-access.ts, net.ts (Socket.IO : état complet puis événements
            numérotés ; socket.ts, request.ts, room-session.ts, upload.ts en sont les morceaux ; les GIF du serveur :
            `features/pickers/gifs/server-gifs.ts`, le code : `features/account/check.ts`), settings/ (onglets), pages/ (hors ligne, fatale,
            avis), players.ts (usePlayers() : nom ou « Toi », teinte et couleur d'un joueur, une seule teinte de secours
            DEFAULT_HUE), styles.ts (LA liste ordonnée des feuilles de style), glass.ts (le ton du verre des éditeurs, un
            réglage de l'appareil : `Device.glass`), kit/ (la page ?kit : une section par fichier,
            dans le dossier de sa couche — tokens/ primitives/ composites/ game/ cards/ poll/ —, trouvée sans liste)
design/     la bibliothèque de composants, en couches (chacune n'importe que celles au-dessus d'elle) ; la liste complète
            de ses pièces : `design/index.ts` et la page `?kit` :
  tokens/     tokens.css (les jetons : couleurs, espacements, rayons, textes, profondeurs --z-*, teintes, durées), base.css
  primitives/ un élément sans logique d'application : Button / LinkButton, IconButton, Pressable (`bare` : sans aspect,
              pour un titre, une carte, une ligne qu'on touche), TextInput,
              Select, Checkbox, Switch (un interrupteur, `role="switch"`), Range, FileInput, Icon (+ icons.tsx, et
              icons-editor, icons-media, icons-draw, icons-apps, icons-book : les outils du Texte riche, le son, le Dessin, les
              applications, Ma Petite Histoire), QrCode (le code QR d'une adresse, en SVG : `lib/qr.ts`), Avatar, Badge, Counter, Crown, CrownRating (l'envie en couronnes : 0 à 10 par
              demi-couronnes, glissé rendu au relâcher, clavier, la moyenne des autres en or fondu et un trait ; son
              échelle pure : crown-scale.ts), Chip / Dot (sans marge extérieure : l'écart est à qui la pose),
              Stack, Divider (un trait, son texte au milieu), Timestamp (l'heure d'un message, sa date au survol),
              VisuallyHidden (un texte pour lecteur d'écran seulement), Thumb, Meter (valeur, parts empilées, paliers), Glass (un bloc sur la surface de verre des boutons
              ronds : l'encart et la barre de réponse de la visionneuse), VolumeGauge (la jauge du volume, verticale ou
              couchée : clic, glissé, molette, flèches ; la valeur en rouge si le son est coupé), Equalizer (les barres
              du son qui joue)
  composites/ plusieurs primitives et un comportement : Field, Note, EmptyState, Choice, Segmented, Tabs, Modal,
              ConfirmDialog, ModalButtons (les boutons d'une fenêtre, empilés à l'étroit ; ou la prop `buttons` de Modal : sous le corps qui défile, toujours visibles), InputGroup (un champ et son préfixe), Slider,
              Sortable (`useSortable`, `SortHandle` : une liste qu'on réordonne), Drawer / DrawerBody / DrawerHeading (un tiroir ouvert
              par sa prop `open`, son corps qui défile, un titre et son trait), Popover / FloatingMenu / Menu / MenuItem / MenuSection (ses sections titrées ; un choix dans un
              menu : Segmented `menu` ; un réglage : MenuSub, son sous-menu à la place du menu ; un menu tenu à la hauteur de sa place défile jusqu'au bout), UnitInput (un nombre et son unité qui bascule : s ⇄ images), NumberStepper (un nombre, entier ou au pas décimal écrit en français, « − » et « + », `role="spinbutton"`, pas et bornes : `lib/number-step.ts`), SearchField (la recherche d'une liste : Effacer, Échap, raccourci ; `lib/search.ts`), ContextMenu (le menu d'un élément : clic droit, appui long — `touchHold={false}` le laisse à l'élément —, Maj+F10), AppFrame (le cadre plein panneau d'une application : barre qui replie ses actions dans « ⋯ », gabarit mesuré), Swatches (une rangée de pastilles de couleur, « Autre couleur » ouvrant le ColorPicker), InlineEdit (un nom changé dans son champ, gardé en quittant le champ), RenameDialog (renommer dans une petite fenêtre), MiniPlayer (les commandes d'un petit lecteur : lecture, position, durée ; le son est à l'hôte), RichSelect (une liste
              déroulante dont chaque option est un aperçu), Marquee (une rangée qui défile au survol), Tilt (une pièce
              qui s'incline sous le pointeur, son reflet), Toolbar (une pastille de boutons, ← → ; en colonne, `wrap` : la suite dans une deuxième colonne quand la place est basse), Lightbox (le
              calque assombri et modal de la visionneuse, sur la zone de son parent), ColorPicker (le sélecteur de
              couleur : carré, teinte, opacité, code hexa ; écrit pour la bibliothèque), Floating (fenêtre près de son bouton : emoji, GIF), Toast /
              Toaster, HoverTip (l'infobulle de la bibliothèque, au survol et au focus : `data-tip`, la date d'un message, une absence ; `data-names`, les noms derrière un compte), PageCard, Panel / PanelHead, List / ListRow (l'aide sous le titre entière, sur autant de lignes qu'il faut), DropZone (un
              fichier déposé ; son indication seulement pour ce qu'elle prend, `acceptType`, une zone autour recevant le reste), LoadingState, ImageGrid (une grille d'images à choisir : les
              stickers du salon), Timer (sur Meter), Countdown / Elapsed (temps restant,
              temps écoulé), RichText, RichInput (le champ d'une ligne dont des morceaux du texte s'affichent en image :
              les emoji du salon dans le champ du chat ; un contenteditable tenu par le composant), Who, ScrollArea (LA zone qui défile : sa barre fine sur le bord, qui grossit
              au survol et se saisit), Reader (la grande fenêtre de lecture sur toute la zone sous l'en-tête : en-tête,
              corps qui défile, pied ; Échap et le fond la ferment)
              — Un habillage (une interface posée sur une image : l'éditeur du Dessin) a une seule hauteur de contrôle,
              le jeton --control-overlay (36 px) : IconButton et Toolbar `size="lg"`, Button `tone="glass"` ; le rond
              d'accent qui glisse sous le bouton enfoncé (glide.tsx, interne : Toolbar `glide`, Segmented
              `tone="glass"` ; il saute sous « réduire les animations »). Sur le verre, une seule règle (glass.css) :
              `.glass` et `.glass-tone` (ce qui s'ouvre du verre sans en être : Menu et Modal `tone="glass"`, un
              Floating ouvert depuis un bouton du verre, de lui-même) redéfinissent les jetons du thème (fond sombre,
              texte clair, --pressed-bg / --pressed-ink à l'accent) que chaque pièce lit. Le ton du verre, sombre (défaut,
              durci : 82 %, texte secondaire à 90 %) ou givré, vient de jetons (--glass-tint, --glass-ink, --glass-muted,
              --glass-opacity, --glass-blur… de tokens.css) que `[data-glass='frost']` redéfinit sur un ancêtre ; les
              pièces les lisent sans les reposer (--glass-ink est l'encre du verre, --on-color celle d'un fond coloré) ;
              GlassToneProvider (le ton d'une interface : la racine de l'éditeur) est suivi par Floating, Menu et Modal en
              ton verre, qui sortent de la racine dans <body> ; sans interface, le verre est sombre ; GlassToneButton,
              le seul bouton de thème (Dessin, page d'un livre, Texte riche, Propositions). Les encres d'état sur le
              verre sont celles du ton (--glass-danger, --glass-warn : 4,5:1 sur sa teinte), et le contraste de chaque
              texte et icône sur le verre est mesuré par les suites e2e (`tests/e2e/contrast.mjs`). Breadcrumb : le fil
              d'Ariane (normal, compact) sur le verre
  game/       les pièces partagées par les activités et les applications : StageLayout (la scène : en-tête, zone,
              actions ; StageActions et StageWord : la colonne des actions et le mot de la manche) et StageHead (titre, sous-ligne, minuteur, outils ; variantes compact et bar), PlayerName (le nom
              et ses marques : « (toi) », hôte, absence, spectateur, parti, robot), Presence (l'absence), PlayerRow
              (sur ListRow : rang, avatar ou pastille, le contexte entier sous le nom, le chiffre de fin d'un classement) ; ResultsPanel / ScoreRow / ResultSteps (résultats d'une manche, l'apparence
              des jeux de cartes partout : l'issue, les points, un court détail en étapes nommées, le calcul à la
              demande), HostNext (« Nouvelle manche » ou « L'hôte lance… »), Announce, RulesModal /
              RulesSection, Felt (le tapis de jeu)
  cls.ts (cls, cssVars), hooks.ts (useEscape, useDismiss, useCopy, useFileDrop…), clock.ts (useNow), pointer-drag.ts
  (usePointerDrag : porter quelque chose au pointeur, au doigt après un appui tenu ; Échap l'annule) : sous toutes les couches ; index.ts : tout, réexporté
features/   une fonctionnalité = ses composants + ses styles + sa logique pure (model.ts, testée)
            chat/ (messages/ — Line.tsx, la ligne d'un message, de ses cartes et des lignes système ; lines.ts, le
            registre des sortes de ligne (`registerChatLine`) : chaque fonctionnalité déclare la sienne, le chat n'en
            nomme aucune —, composer/ — l'état du champ partagé par ses pièces (la réponse, la modification, la
            fenêtre d'une commande) : `ChatComposerProvider` / `useChatComposer`, context.tsx, lu par le champ, la liste des
            messages (`MessageList` : « Répondre », le crayon) et les fenêtres ; `list.testing.tsx` monte la liste dans
            son fournisseur pour les tests —,
            commands/ : chaque commande déclarée une fois, registry.ts ; son contexte lu dans le salon, context.ts ; docs/ : la carte d'un document et la source
            `chat` du lecteur ; pictures/ : la source `chat` de la visionneuse, sa barre de réponse ; video/ : le lecteur
            YouTube, gardé hors du message)
            pickers/ (les fenêtres du champ de saisie : emoji/, gifs/, le menu des liens, les suggestions @ et :, sur le
            composite SuggestList de design/ — des données simples `shown`, que le chat, l'éditeur du Texte riche et la
            barre d'adresse du Navigateur calculent chacun — ; et PicturePicker.tsx, un sticker du salon ou un emoji pris
            en image, `ROOM_PICTURES` : les sélecteurs de l'outil « Insérer » du Dessin et d'une page de livre)
            viewer/ (la visionneuse d'image, par sources — registerViewerSource / openViewer (sources.ts : une source
            rend son image dans ViewerFrame, suivie en direct, avec son auteur, son heure, son texte et ses fenêtres) ;
            ImageViewer ne nomme aucune source ; ses sources sont chez leurs fonctionnalités : chat/pictures,
            proposals)
            poll/  wheel/  disk/  cards/ (+ tarot/ tdc/ holdem/ coinche/ ; game.ts : le contrat d'un jeu, games.ts :
            le registre `CARD_UI`, steps.ts : les outils purs de leurs pas) — une activité : son entrée activity.tsx
            rooms/ (+ People, les joueurs du tiroir)  account/  palmares/  credit/  vote/  activity-picker/
            draw/ (Dessin, add-draw-app : editor/ — l'éditeur réutilisable, son contrat dans types.ts —, app/ —
            l'application : DrawApp, l'accueil et ses cartes, la fenêtre de création — format, « Animation », fond —,
            l'enregistrement (useSaver), request.ts — la demande `draw` d'une autre application —, storage/ — les
            projets sur l'appareil, une base IndexedDB par portée, ou en mémoire seulement ; l'entretien des 30 jours ; un projet
            v1 s'y rouvre migré, ses pas gardés aussi). Dans l'éditeur : `store/levels.ts` (le **niveau ouvert** : le
            store garde le document du projet et le chemin du niveau ; `rootDoc`, `levelDoc` — la composition ouverte
            vue comme un document —, `frameIndexOf`), `levels/` (les compositions : fil d'Ariane et « ✓ Appliquer »,
            entrer / sortir, Échap, Annuler qui ramène au bon niveau, la **matérialisation** — `bake.ts` : « Mixer en
            une animation » et « Figer en images », le modèle dit quoi rendre, le web rend les images, le modèle les
            prend —), `motion/` (l'évolution : le bandeau Début | Fin, l'amorti, le sens et les tours, les ◆ de la
            plage, « Enchaîner » `chain.ts` ; chaque choix un pas, `start.ts`), `anim/` (la frise, sa portée « Image |
            Sélection | Toutes » en tête de son « ⋯ », qui donne aussi sa présence à un nouveau calque — l'option
            `onScope` de l'entonnoir `store/funnel.ts` —, « Aussi sur », les poignées de plage `span-drag.ts`),
            `layers/clipboard.ts` (copier, coller des calques : la copie dans le store, une marque à nous dans le
            presse-papiers ; Ctrl+C et Ctrl+V lus sur le document tant que l'éditeur a le focus, `import/useImports.ts`) ;
            le **ton du verre** (sombre durci ou givré) et le **panneau des calques replié** se choisissent à la racine
            de l'éditeur (gardés sur l'appareil par l'hôte) ; le ton se lit par les jetons de `glass.css`
            decks/ (Paquets de cartes, add-decks-app : la table des créations — cartes posées, lancées, rangées —,
            un jeu d'atouts et ses 22 cartes, le cadrage d'une image, un dos, un jeu de noms de robots — les pastilles de
            la table, `BotPills` — ; « Apparence des cartes » dans « Partie »)
            browser/ (le Navigateur, une application : barre d'adresse, signets, suivi par webNavigation, cartes flottantes
            notices.ts, cadres refusés montrés quand même avec l'accès à tous les sites bypass.ts)
            sound/ (le son de l'extension, add-sound-player : store.ts — les sources, 3 s avant le lecteur, 20 s avant
            son départ, la plus récente —, bridge.ts — les cadres des sites par runtime.connect —, le lecteur de
            l'en-tête (SoundSlot, SoundPlayer, SoundMenu « Ce qui joue »), SoundSettings, memory.ts — le réglage gardé)
            apps/ (le mode applications, openspec add-personal-apps : registre des applications — une entrée chacune,
            son point d'entrée chargé à la demande par import(), et au besoin son entretien `housekeep` (un petit
            morceau lancé au chargement des applications, ouverte ou non : housekeep.ts) et `foldChatBelow` (la
            largeur sous laquelle l'afficher replie le volet de gauche, tenu par App.tsx : fold.ts) —, bulles de
            l'en-tête, lanceur, scène des applications, confirmations ; leur API : appSlot / useAppSlot, useAppDot dans
            api.ts ; open.ts : openApp(id, demande?), le seul moyen d'ouvrir une application d'ailleurs, et
            useAppRequest(id, prendre) — la demande typée par l'application elle-même (`AppRequests` augmentée dans
            son module), gardée en mémoire jusqu'à ce qu'elle la prenne, oubliée à l'annulation ou à la fermeture ;
            `ReturnPath`, la sortie de retour d'une demande)
            richtext/ (le Texte riche, add-richtext-app, add-proposals-app, add-book-app : deux entrées — `index.ts`, la
            légère (modèle, carte, lecteur, `sendDoc`, le texte d'un livre BookDocView et son ajustement fitScale), et `editor/index.ts`, la lourde (Tiptap), que seuls les hôtes de l'éditeur importent ;
            personne d'autre n'entre plus avant : view/ — le document rendu par React, le
            même dans l'aperçu, le lecteur et les cartes ; ses tableaux dans une ScrollArea horizontale ; DocCardView,
            la carte présentationnelle (tête et actions de l'hôte, premières lignes, vignette) —, editor/ — l'éditeur
            réutilisable, Tiptap 3 : DocEditor monté par un hôte avec un profil (profile.ts : le dialecte — le
            document du chat, ou la page d'un livre, codec.ts / convert-book.ts —, les parties offertes DocParts, titre
            facultatif ou obligatoire, usage des images envoyées, mentions spéciales, mots ; TEXT_PROFILE), ou DocBox, la
            boîte d'écriture d'un livre (sa barre rendue dans le conteneur de l'hôte, son historique piloté par sa
            poignée, l'ajustement en direct), et son contrat (types.ts :
            DraftStore — où l'hôte garde le brouillon —, l'action de l'hôte, un bandeau, la poignée DocEditorHandle
            final/reason/clear/flush/isBlank, le ton du verre `glass` / `onGlassChange` : la barre sur le verre, le
            bouton de thème au bout) ; nœuds, barre verticale, médias, suggestions @ et :, tableaux (vue, barre,
            création, collage coupé), pied et bandeau génériques ; le salon donné par l'hôte (prop `room`, editor/room.ts ; `useRoomForEditor` côté hôte), ses choix propres à chaque éditeur (picks.tsx) ; il n'importe
            aucun hôte et ne lit que ce que `EDITOR_MAY` liste : scripts/richtext-boundaries.mjs —, app/ — l'application, hôte de l'éditeur : RichTextApp
            (brouillon en mémoire `text`, doc:post / doc:edit), open.ts (mise de côté, modification de 15 min) —,
            reader/ — le lecteur par sources : registerReaderSource / openReader (une source rend son document dans
            ReaderFrame ; `chat` : chat-reader.tsx), l'aperçu à part ; DocReaderHost ne nomme aucune fonctionnalité —,
            DocCard (la carte dans le chat), convert.ts (éditeur ↔ document v1), fonts.ts (les polices fournies du menu
            « Police », chargées à la demande, prises à leur entrée `src/fonts`))
            proposals/ (les Propositions, add-proposals-app : ProposalsApp — la liste d'un salon, 20 par page, « Par date » /
            « Par couronnes » —, ProposalCard (DocCardView + couronnes), Rating (CrownRating et ses mots : la moyenne
            des autres n'arrive qu'après mon avis, règle 4), reader.tsx (source `proposal` du lecteur : `proposal:get`,
            suivi en direct — live-proposal.ts —, « Modifier » et « Supprimer » de l'auteur pendant 15 min),
            picture.tsx (source `proposal` de la visionneuse : une image de la proposition lue), Write (DocEditor monté avec
            PROPOSAL_PROFILE, brouillon et brouillon de modification en mémoire de l'application : `edit.ts`), csv.ts
            (export, formules neutralisées), list.ts (règles pures : pages, évènements en direct, rien ne bouge sous
            le pointeur), store.ts (la liste partagée entre l'application et le lecteur), open.ts (`openApp('proposals',
            { open | edit })`) ; le direct : l'évènement `proposal` de net.ts passe par app/proposal-live.ts ; la ligne
            du chat : chat-line.tsx)
            book/ (Ma Petite Histoire, add-book-app : voir « Ma Petite Histoire » plus bas)
lib/        fonctions partagées, sans vue : texte en segments (rich-text.ts), mentions (mentions.ts), textes (text.ts), tailles de fichier (bytes.ts), routes des images (media-url.ts), les données d'un message relues prudemment — un document, une proposition — et le vote en cours (message-data.ts), durées (time.ts), liens, emoji, appareil,
            caches, géométrie, IndexedDB (idb.ts : notre enveloppe à promesses), sortie du son du panneau (sound-output.ts : un AudioContext partagé — audioContext() —, le gain général), une image gardée dans une œuvre (keep-picture.ts : compressée sur l'appareil, le Dessin et le livre) et l'empreinte
            d'un fichier (blob-id.ts : SHA-256), une valeur par serveur et compte dans `localStorage` (scoped-store.ts),
            le disque plein dit à part des autres échecs d'un magasin (storage-error.ts), un zip écrit fichier par fichier
            (zip.ts : fflate, pour les sorties du livre), le code QR (qr.ts, sa bibliothèque chargée à la demande), une
            touche gardée par le champ où l'on écrit (typing.ts), une liste cherchée sans casse ni accents (search.ts),
            messages non lus (unread.ts : ce que le panneau décide ; la règle des pastilles — compte,
            mentions, réglage, ton — est celle de @slopesque/shared, partagée avec la bulle de l'icône)
            (sans DOM, sauf la copie de secours clipboard.ts, et image-file.ts : le
            format d'un fichier, sa réduction avant l'envoi sur un OffscreenCanvas, l'image collée ; save-file.ts :
            un fichier enregistré par le navigateur, `saveAs` par le lien caché de son composant) ; comme design/,
            n'importe rien de features/ ni d'app/ ; l'extension : ext.ts (`closePanel`, `deviceArea` :
            la mémoire de l'appareil, `permissionsApi`) et site-access.ts (`sitesAccess`, l'accès à tous les sites) ;
            leurs clés et noms de messages sont ceux de `@slopesque/shared/panel-wire`
fonts/      les polices fournies (seize familles, leurs fichiers et licences, leur chargement FontFace) : le Dessin, le
            Texte riche et le livre les prennent par leur entrée index.ts seulement ; n'importe rien de features/ ni d'app/
fx/         effets plein écran (canvas, éléments construits par le DOM ; ils ne lisent pas le store : `playEffect(e, room)`)
```

Règles (vérifiées par `pnpm --filter @slopesque/web lint` : `scripts/check-source.mjs`, ESLint, `tools/check-size.mjs`) :

- **Jamais de HTML texte** : ni `innerHTML`, ni `insertAdjacentHTML`, ni `dangerouslySetInnerHTML`. React échappe le
  texte des joueurs ; un message passe par `<RichText>` (liens, emoji, codes `:rire:`, emoji du salon).
- **Les pièces de `design/`** plutôt qu'une classe `btn`, `field`, `modal`… refaite à la main. Un nouveau composant
  générique va dans `design/`, dans sa couche (avec sa démonstration dans `app/kit/` et ses tests) ; une variante propre à un jeu reste
  dans sa fonctionnalité. Une couche de `design/` n'importe que les couches au-dessus d'elle, et `design/` ne lit ni
  le store ni le réseau (ses valeurs lui viennent par ses props ; de `@slopesque/shared`, des types seulement).
- **Couleurs** : un jeton de `tokens.css`, ou une propriété nommée en tête de la feuille de la fonctionnalité
  (`--cg-*`, `--hd-*`, `--co-*`, `--tarot-*`). Aucune couleur en dur dans une règle.
- **Jetons de mise en page** : une valeur qui a un jeton exact (espacement, rayon, taille de texte, profondeur
  `--z-*`, teinte) s'écrit avec lui (`gap: var(--space-3)`, jamais `gap: 6px`) ; une propriété CSS en ligne passe par
  `cssVars()` (`design/cls.ts`), jamais par `as CSSProperties` hors de `design/`.
- **Garde-fous de la bibliothèque, stricts** (`scripts/library-rules.mjs` les mesure, `scripts/library-check.mjs`
  les juge) : aucune classe de la bibliothèque re-stylée hors de `design/` (`RESTYLE`, qui refuse aussi un contrôle re-stylé par un sélecteur d'élément — `.x input` — et tout `!important` : ses racines, lues dans les
  feuilles de `design/` — la classe par laquelle commence un sélecteur : `btn`, `tag`, `panel`, `list-row`, `toast`…, hors
  `tokens/` —, et les classes de contenu que l'utilisateur d'une pièce
  pose lui-même, `modal-text`, `modal-list`, `danger-text` ; un composant
  s'adapte par ses props ou par les propriétés CSS documentées en tête de sa feuille, posées sur la classe de la
  fonctionnalité, comme `--btn-pad` ou `--badge-pad`), aucune classe stylée seulement par une autre fonctionnalité,
  ni, à l'inverse, une feuille qui style une classe que pose seulement une autre partie de l'application — une autre
  fonctionnalité, la coque — (`CROSS_FEATURE` ; une face de carte prend sa taille de `--card-w` / `--card-h`), les valeurs de mise en page par les jetons (`LAYOUT_VALUES` ; une géométrie propre : une propriété
  nommée en tête de la feuille), chaque export de `design/index.ts` dans la page `?kit` (`NO_KIT`), dans un test
  (`NO_TEST`) et importé par l'application hors de `design/` et du kit (`UNUSED` : une pièce que l'application n'importe pas
  mais qu'une pièce utilisée rend, `<Counter` dans `IconButton`, compte comme utilisée), ni `confirm(`, ni `alert(`, ni `prompt(` (`NATIVE_DIALOGS`), `as CSSProperties` seulement dans
  `design/` (`STYLE_CASTS`), aucun bloc de 4 déclarations ou plus répété d'une feuille à l'autre
  (`DUPLICATE_BLOCKS`), aucune classe sélectionnée par une feuille qu'aucun source de l'application n'écrit — un mot
  d'une chaîne (`className`, `cls(…)`, `classList`, un sélecteur passé à `closest`) ou du texte d'un gabarit, un gabarit
  qui construit une classe d'un préfixe (`is-${…}`, `disk-col-${…}`) écrivant toutes celles du préfixe, les tests
  exceptés : une classe renommée dans le code et oubliée dans sa feuille, une règle morte (`ORPHAN_CLASSES`,
  `scripts/orphan-classes.mjs` ; exceptions : les classes qu'une bibliothèque pose, ProseMirror…), aucune zone qui défile seule — `overflow: auto | scroll` hors de la `ScrollArea`
  (`RAW_SCROLL`, `scripts/raw-scrolls.mjs`), aucun fichier déposé lu à la main — `dataTransfer.files` : `useFileDrop` (`RAW_DROP`), aucune liste dont une feuille ôte les puces à la main — `list-style: none` : `Stack as="ul"` ou `List` (`RAW_LIST`), l'option « réduire les animations » lue par `lib/motion.ts` seul, aucun import d'un fichier de `design/` hors de `design/index.ts` (le kit seul
  lit le dedans), les exports de `design/index.ts` rangés par couche puis par chemin. Les scripts lisent le source par
  `scripts/source-scan.mjs` et ont chacun leur test (`scripts/*.test.mjs`). Chaque écart fait échouer `pnpm check`, sauf une exception nommée.
- **Ajouter une exception justifiée** : dans `scripts/source-allowlist.mjs`, sous la liste qui la signale, l'écart
  précis et sa raison en une ligne, comme les entrées de `DOM_BUILD` — `RESTYLE`, `DUPLICATE_BLOCKS` :
  `{ '<feuille>': { '<sélecteur>': '<raison>' } }` (`RAW_SCROLL` aussi ; `ORPHAN_CLASSES` : `{ '<feuille>': { '<classe>': … } }`) ; `CROSS_FEATURE` : `{ '<composant>' ou '<feuille>': { '<classe>': … } }` ;
  `LAYOUT_VALUES` : `{ '<feuille>': { '<propriété>: <valeur>': … } }` ; `NO_KIT`, `NO_TEST`, `UNUSED` :
  `{ <export>: … }` ; `NATIVE_DIALOGS`, `STYLE_CASTS`, `CSS_IMPORTS` : `{ '<fichier>': … }` ; `HTML`, `COLOURS_TS`, `CONTROLS` :
  `{ '<fichier>': [<nombre permis>, '<raison>'] }` (le nombre ne fait que baisser). Une exception qui ne correspond plus à
  rien, ou sans raison, fait échouer la vérification : la liste ne fait que rétrécir. Une exception est un dernier
  recours (une refonte en cours, une cible sous 24 px gardée faute de changement visible accepté…), jamais un
  raccourci.
- **Styles** : une feuille par composant ou fonctionnalité, à côté de son code, ajoutée à `app/styles.ts` (`app/dev-styles.ts` pour le kit et le labo du Dessin, hors du build de l'extension) à son
  niveau (jetons → base → design → app → features → fx → infobulle → page ?kit, dont chaque règle est sous ses propres
  classes) ; jamais d'`import` CSS dans un composant.
- **Défilement** : toute zone qui défile est une `ScrollArea` (openspec `update-scroll-area`) — `className` pour sa
  place (`flex`, `max-height`, bordure qui ne défile pas), `viewClassName` pour sa mise en page (la vue qui défile,
  `as="ul"` pour une liste), `ref` pour l'élément qui défile ; la barre fine est dessinée sur le contenu, elle ne prend
  aucune place. Amener un élément en vue : `revealIn(vue, élément, { inline, block })`, qui ne fait défiler que la vue,
  jamais `scrollIntoView` (qui fait aussi défiler les ancêtres — une boîte `overflow: hidden`, la page du panneau — quand
  la vue ne va pas assez loin) ; une boîte qui ne doit jamais défiler coupe son débordement par `overflow: clip`. Exceptions nommées : le document d'une page dans son propre onglet (`?kit`, installation).
- **Taille** : 300 lignes au plus par fichier (sinon un commentaire `size-exception:` dit pourquoi en tête), vérifiée
  dans tous les paquets (et dans `tools/`, par `pnpm lint:tools`) par `tools/check-size.mjs`.
- **Commentaires sans histoire** : un commentaire décrit le code tel qu'il est ; ni identifiant de tâche (`APPS-004`,
  `A4-n`), ni « round N » (hors des jeux de cartes), « jalon », `semicirculardisk`, « Moved from <fichier> », ni date
  `AAAA-MM-JJ` (hors des mesures de duel de `packages/engines/tools/`). Même lancement, `tools/check-comments.mjs` (il ne
  lit que les commentaires) ; une vraie exception se nomme dans le script. Spec : `openspec/changes/add-comment-guard`.
- **Hooks et React Compiler** : les règles des hooks et des dépendances complètes, et toutes celles du React Compiler
  de `recommended-latest` (`refs`, `purity`, `immutability`, `set-state-in-effect`, `static-components`, `use-memo`,
  `preserve-manual-memoization`, `globals`…), en erreur (ESLint `eslint-plugin-react-hooks`, `eslint.config.js`) :
  pas de ref lue au rendu, pas de `Date.now()` au rendu (`useNow`, `useServerNow`), pas d'état recopié d'une prop par
  un effet (le calculer au rendu, ou une `key`). Une valeur qu'un effet lit sans devoir le relancer passe par
  `useEffectEvent`. Une règle ne se désactive que pour une ligne, sa raison à côté
  (`eslint-disable-next-line <règle> -- <raison>`), pour un vrai faux positif : aujourd'hui seulement
  `useChatScroll` (un effet de mise en page relancé par l'identifiant du dernier message, exprès).
- **Le compilateur React n'est pas activé** (`vite.config.ts` : `react()` seul) : ses règles ESLint sont en erreur, mais
  rien n'est mémoïsé pour nous ; un composant lit donc le store par des sélecteurs fins (`app/session.ts`).
- **Le mode applications** (`features/apps/`) : sa surface publique est `api.ts` (`appSlot`, `useAppSlot`…), `open.ts`,
  `catalog.ts` (`AppId`, `appOf`), `guards.ts` et `testing.ts` ; une fonctionnalité n'importe pas le reste (le contrôle
  13 de `check-source.mjs`, `scripts/apps-boundaries.mjs` ; aucune exception). Une application déclare
  ses mémoires une fois, dans son `memory.ts` (`appSlot(app, clé, défaut, garde)` : une valeur invalide revient au défaut).
  Une application plantée (une erreur au rendu) est contenue par `AppBoundary` : « Cette application a planté. », le
  reste du panneau continue. **« Bientôt »** : le mécanisme (`status: 'soon'` du catalogue, `trySoon`, `SoonApp` ; pour
  une activité, `soon` de son `ActivityDef`, voir « Les registres de l'interface ») sert à
  annoncer et préparer une application ou une activité à venir sans la rendre disponible : elle répond à sa commande et
  figure dans les menus qui lui correspondent, marquée « Bientôt », mais ne s'ouvre pas (en développement seulement,
  l'appareil peut l'ouvrir comme une coquille vide).
- **La table de cartes** (`features/cards/`) : hors d'elle et de `app/`, une fonctionnalité (Paquets de cartes) n'en
  importe que les faces, `features/cards/faces` (`PlayingCard`, `CardBack`, `BackFace`, `TrumpCard` et ses formes,
  `ArtImage`, `SeatPill`, `ROBOT_COLOR` ; le contrôle 15 de `check-source.mjs`, `scripts/cards-boundaries.mjs`).
- **Les lignes du chat** : la liste (`features/chat/messages/`) et ses règles (`features/chat/model.ts`) n'importent
  aucune autre fonctionnalité que les fenêtres du champ (`features/pickers/`) ; une sorte de ligne passe par le registre
  `messages/lines.ts` (le contrôle 17 de `check-source.mjs`, `scripts/chat-boundaries.mjs`). Le chat garde le
  `<li class="msg" data-msg>` de chaque ligne, un seul composant (`Line.tsx`, qu'habille aussi `Message.tsx`) ; une carte se
  règle par sa propre classe (sa marge : `--chat-line-margin`, que lit `.msg`).
- **Les surfaces des fonctionnalités** : une fonctionnalité n'importe une autre que par ses fichiers de premier niveau
  (`features/<f>/open.ts`, `api.ts`, `store.ts`…), jamais un fichier d'un sous-dossier (le contrôle 18 de
  `check-source.mjs`, `scripts/feature-imports.mjs`) ; ce que gardent déjà les contrôles 11 à 13 et 15 (le Dessin, le
  Texte riche, le mode applications, la table de cartes) leur reste, les tests aussi ; les paires qui restent sont des
  exceptions nommées (`CROSS_IMPORTS`, une ligne de raison chacune), liste qui ne fait que rétrécir.
- **La page `?kit`** (`app/kit/`) : chaque fichier `.tsx` d'un dossier de couche (`tokens/`, `primitives/`,
  `composites/`, `game/`, `cards/` pour la table de cartes) est une section : il exporte `title`, sa démonstration en
  `default` (variantes, tailles, états) et, s'il le faut, `order` (son rang dans la couche, 50 par défaut). Aucune
  liste à tenir : `sections.ts` les trouve (`import.meta.glob`). Données statiques seulement (rien du réseau ; une
  section qui a besoin d'un salon le pose au premier rendu, jamais à l'import). Vue dans `pnpm dev` (`?kit`, `?kit=light`, `?kit=dark`) et dans sa propre construction
  (`vite build --mode kit`), jamais dans celle de l'extension ; `pnpm --filter @slopesque/e2e kit` en prend une capture
  par section, en clair et en sombre (`tests/e2e/shots/kit/`).
- **Tests de comportement** : un test qui clique, tape ou attend (Testing Library, `user-event`) commence par
  `// @vitest-environment happy-dom` ; les autres restent sans DOM (`renderToStaticMarkup`). `src/test-setup.ts`
  (`setupFiles`) déclare l'environnement de test à React (`IS_REACT_ACT_ENVIRONMENT`), démonte ce qu'un test a rendu
  (`afterEach(cleanup)` : un test n'écrit pas le sien) et tait le seul message attendu de happy-dom, la page d'un
  iframe qu'il ne charge pas ; un `console.error` que le test n'a pas déclaré (`expectConsoleError(/message/)`,
  `src/testing/console.ts`) le fait échouer, tel un « not wrapped in act » : l'action d'un test hors du rendu
  (`focus()`, `dispatchEvent`, un `setState` de store) se fait dans `act`, et un test async attend ce qu'il a lancé.
  Les rappels d'un `MutationObserver` s'exécutent déjà dans `act` (le setup). Un salon, un compte ou un membre de test se construit entier (`src/testing/room.ts` :
  `roomState()`, `account()`, `member()`, jamais `{…} as RoomState`, que ESLint refuse), le faux réseau d'un test de
  composant est `src/testing/net.ts`. Ce que rend un composant se compare par `outline()` / `outlineAll()` (`src/testing/outline.ts` : l'élément, ses classes en ensemble, ses attributs, ses enfants lus dans le DOM, pas une chaîne HTML) ; les tests de `design/` sont un fichier par pièce (`button.test.tsx` à côté de `Button.tsx`), jamais un fichier par vague. Un moteur de dessin sans canvas : `fakeKit` (`features/draw/editor/test/`).
  Ces dépendances sont de développement : rien dans l'extension.
- **Le temps** : une durée s'écrit par `lib/time.ts` (`formatDuration` : `'seconds'`, `'short'`, `'long'`, `'clock'`,
  et des options pour garder l'écriture de chaque écran), jamais par un formateur de la fonctionnalité ; l'heure du
  serveur (mon horloge corrigée du décalage mesuré à la connexion) par `useServerNow()` / `useClockSkew()`
  (`app/clock.ts` : `useServerNow`, `useClockSkew`), jamais en lisant `clockSkew` dans le store.
- **Erreurs** : l'erreur qu'une action faite hors du chat reçoit du serveur (réglages, compte, rôle d'hôte, coup refusé
  à une table de cartes) passe par `fail()` du store et s'affiche en `Toast` (le `Toaster` de `App`), où que l'on soit
  dans le panneau : opaque, 3 s au plus, la même erreur répétée en un seul `Toast` ; une commande du chat ou une action
  dans le chat (réaction, vote) répond sous le chat (`note` du store) ; une scène garde sa ligne.
- **La bande du bas d'une scène** : l'élément qui porte ses actions et sa ligne d'information est marqué
  `data-toast-floor` (les actions de `StageLayout` le sont d'office ; une table de cartes marque `.cg-me`, le chat en
  scène sa note, son panneau et son champ — de plusieurs frères, le premier affiché compte) ; le `Toaster` se pose
  au-dessus, centré sur elle (ancre CSS, `toast.css`), jamais dessus. Aucune fonctionnalité ne place le `Toast`.
- **Logique pure à part** : calculs, géométrie, tris et libellés dans `model.ts` (testés par Vitest) ; les
  composants affichent. Un rayon du Demi-disque est une valeur 0 → 100 ; seuls `model.ts` et `amphi-model.ts` du disque
  parlent en coordonnées SVG.
- **Pas d'élément construit à la main** : ni `document.createElement`, ni `createRoot(`, ni `new DOMParser` hors des
  exceptions nommées de `scripts/source-allowlist.mjs` (`DOM_BUILD`, chacune avec sa raison) : la racine de l'app
  (`main.tsx`), les effets (`fx/`), les vols de cartes et de jetons, la copie de secours, les canvas (image allégée,
  carte de chaleur). Une fenêtre près de son bouton est
  un `Floating` ; l'élément web du sélecteur d'emoji (`features/pickers/emoji/picker.ts`, un seul pour le panneau) est
  pris dans la fenêtre React qui le montre.
- **Animations** (cartes, jetons) : impératives, hors React, en clonant les nœuds déjà rendus (une pièce qui vole
  sans modèle sur la table, comme les jetons du Hold'em, est dessinée par React dans sa propre petite racine) ; une
  pièce en vol est posée dans la table (`launch` de `cards-anim.ts`, couche `--cg-z-fly`), jamais sur la page : elle
  passe sous les plis revus et les résultats.

**Ajouter un composant à la bibliothèque** : un fichier PascalCase dans sa couche de `design/` (`primitives/`,
`composites/` ou `game/` : il n'importe que les couches au-dessus), sa feuille à côté (ajoutée à `app/styles.ts` avec
les autres feuilles de `design/`, sur les jetons, aucune valeur en dur), le commentaire en tête (à quoi il sert, ses
props, ses propriétés CSS, ses classes) ; son export dans `design/index.ts` (avec ses types) ; ses racines
protégées d'elles-mêmes (lues dans sa feuille par `scripts/library-rules.mjs`) ; sa section du kit, `app/kit/<couche>/<Nom>.tsx`
(`title`, `order`, sa démonstration en `default` : variantes, tailles, états, données statiques), et ses tests dans
`design/` (balisage par `renderToStaticMarkup` ; comportement — clavier, Échap, clic dehors, temps — avec Testing
Library sous `// @vitest-environment happy-dom`). Il sert aussitôt à une fonctionnalité (`UNUSED`) ; les captures du
kit (`pnpm --filter @slopesque/e2e kit`) montrent sa nouvelle section.

**Ajouter une fonctionnalité** : `features/<nom>/` (composants, `<nom>.css`, `model.ts` + tests), la feuille
ajoutée à `app/styles.ts` ; une activité : voir plus bas ; pour une application, une ligne dans `apps/catalog.ts` et
dans `apps/registry.ts`, ses mémoires dans son `memory.ts`.

**Les registres de l'interface** (openspec `refactor-web-registries`) : comme le serveur trouve ses activités et ses
jeux par `@RoomActivity()` et `@TableGame()`, l'interface les lit dans deux registres, et la coque ne les nomme pas. Une
activité est un `ActivityDef` (`app/activity.ts`), déclaré dans son dossier (`features/<activité>/activity.tsx`) et
listé une fois dans `app/activities.ts` (`ACTIVITIES`, une ligne par activité, dans l'ordre de la fenêtre) : sa scène
(`Stage`, `null` pour le chat), son icône, son image et son aide dans la fenêtre des activités, ses noms pour
`/activity`, ses formats (un choix complet chacun : les modes du Demi-disque, les jeux de cartes), son choix sans format
(`alone`), et pour Partie son aide, son titre, les réglages de l'hôte (`Settings`) et les lignes lues par les autres
(`rows`, `Info`), et pour la bulle du Salon son nom (`label`) et son tour (`myTurn`) quand ils lui sont propres :
`features/apps/room-info.ts` ne nomme aucune activité (garde-fou 16). Un jeu de cartes est un `CardGameUi`
(`features/cards/game.ts`, la moitié « interface » du `CardGame` du serveur), déclaré dans
`features/cards/<jeu>/game.tsx` et listé dans `features/cards/games.ts` (`CARD_UI`, un type associé à la clé :
`CARD_UI[k]` est le `CardGameUi<k>`) : sa table, tirée des props communes de la scène (`CardTableProps` : la vue de sa
place, la table, la file, `act`…), ses règles, ses pas dans la file des vues (`GameSteps` : son état de file, ses vols,
ses pauses et ses annonces ; son propre état de file déclaré par `declare module '../game' { interface CardGameQueues {
<jeu>: … } }`, comme `CardGameViews`), ses mots (aide, ligne de la fenêtre, noms pour `/activity`, « la manche » ou « la
donne », note sur les joueurs) et ses réglages (`GameSettings` ou `null`). `useCardsQueue.tsx`, `CardsStage.tsx`,
`PreDeal.tsx` et `CardsSettings.tsx` ne connaissent que le contrat. Le contrôle 16 de `check-source.mjs`
(`scripts/registry-boundaries.mjs`) le tient : la coque (`app/`, hors `kit/`, `styles.ts`, `dev-styles.ts` et le
registre) ne nomme aucune activité que le chat — celle par défaut du salon, qu'elle montre elle-même — ni aucun jeu, et
n'importe le dossier d'aucune ; la lecture du salon par la bulle du Salon (`features/apps/room-info.ts`) ne nomme aucune
activité ni aucun jeu ; la table commune (`features/cards/`, hors le dossier de chaque jeu et `games.ts`) ne nomme aucun
jeu ; les clés sont lues dans le protocole. **« Bientôt »** : une activité ou un format marqué `soon` reste dans la
fenêtre, la liste de Partie et `/activity`, marqué « Bientôt » (« (bientôt) »), mais ne se choisit pas (la commande
répond qu'elle arrive bientôt).

**Ajouter une activité (interface)** : son dossier `features/<activité>/` (sa scène, ses réglages, sa feuille dans
`app/styles.ts`) et son `activity.tsx` (`ActivityDef<'<clé>'>`) ; une ligne dans `ACTIVITIES` (`app/activities.ts`).
Ni `Stage.tsx`, ni le tiroir de gauche, ni Partie (`GameTab.tsx`, `GameInfo.tsx`), ni la fenêtre des activités, ni
`/activity` ne changent. Hors du registre, encore : sa vue nulle dans `testing/room.ts`, et le Palmarès
(`features/palmares/model.ts`) si elle compte des scores.

**Ajouter une sorte de ligne au chat** (une application qui publie dans le chat) : la sorte et son `data` dans
`MessageDataOf` (`packages/shared/src/protocol/chat.ts` ; `MessageView` en est l'union, le serveur l'écrit dans
`messageView`), puis, dans la fonctionnalité, un fichier `chat-line.tsx` qui appelle une fois
`registerChatLine(sorte, …)` (`features/chat/messages/lines.ts`) : `line` — sa ligne à elle, une carte ou une ligne du
salon (`room`) : ses classes sur le `<li class="msg">` du chat et son contenu, null s'il lui manque ce qu'elle montre (une
ligne du salon à la place) —, ou `body` — un message de joueur dont la bulle montre son contenu à la place du texte (la
carte d'un document), avec sa classe —, et au besoin `quote` (le mot d'une citation : « Texte riche ») et `edit` (modifié
ailleurs que dans le champ ; la réponse, elle, passe par le contexte du champ, `onChatReply`). Une ligne dans `app/chat-lines.ts`, qui charge les sortes avec l'application. Ses styles
dans sa feuille, sur ses propres classes. Une sorte que rien ne déclare est un message de joueur, ou une ligne du salon.

**Ajouter un jeu de cartes (interface)** :

1. Son dossier `features/cards/<jeu>/`, sur le patron des quatre jeux : `<Jeu>Table` (la table : `CardTable`, le
   squelette commun — en-tête, places, pile et sa ligne, tapis, ma part, résultats —, `TableHead`), `<Jeu>Seats` (les
   autres places : `Seats`, `SeatPill` — le retard, bord rouge et « Exclure ? », par `lateOf` et `onKick` —,
   `TableBadge`), `<Jeu>Middle` ou `<Jeu>Pile` (le centre), `<Jeu>Me` (ma main, `Hand`, et ses boutons) et
   `<Jeu>Watch` (le spectateur : `JoinBar` sur `JoinSeats`), `<Jeu>Results` (au premier plan : `TableResults`,
   `ResultsPanel`, `ScoreRow`, `ResultSteps`, `HostNext`), `<Jeu>Card` (sa face sur `faces/` : `PlayingCard`,
   `TrumpCard`), `<Jeu>Rules` (une `RulesModal`), `<Jeu>Announce` (ses annonces, `Announce`), `<Jeu>Settings` (ses
   réglages : `GameSettings` de `settings/fields.tsx`, ses champs et ses lignes lues par les autres), `model.ts`
   (libellés et calculs, testés ; `plural`, `pluralS`, `fmt` de `cards/model.ts`), `results.ts` (les mots des
   résultats, chaque nombre tiré du moteur). Un jeu de levées prend les pièces de `Tricks.tsx` (`TurnLine`,
   `TrickCards`, `WonPile`, `TricksView`, `trickClosed`). Pièces communes encore : `TableCard`, `LeaveTableButton`,
   `WatchBar`, `ChoiceCard` / `ChoiceHand` et `Stamp`, `ChipFace` et `TableToggles.tsx`.
2. Son entrée, `<jeu>/game.tsx` (`CardGameUi<'<jeu>'>`) : sa table branchée sur `CardTableProps`, ses règles, ses mots,
   ses réglages, et ses pas (`GameSteps`, au besoin dans `<jeu>-step.tsx`) : ses vols (`plays` : ses cartes posées
   dans l'ordre, `sameDeal` : la même donne ; les outils purs de `steps.ts` — `newPlays`, `trickPlays`,
   `trickTaken`, `roundOf`), ses étapes et ses annonces (les outils de `QueueTools` : `fly`, `hold`, `show`,
   `setAnnounce`…) ; ses marques DOM dans `dom.ts` si ses vols en lisent de nouvelles.
3. Une ligne dans `CARD_UI` (`features/cards/games.ts`).
4. Hors du registre : sa feuille dans `app/styles.ts`, sa vue nulle dans `testing/room.ts`, ses colonnes et ses lignes
   au Palmarès (`features/palmares/model.ts`).

Ni `CardsStage.tsx`, ni la file des vues et ses vols, ni l'avant-donne, ni Partie, ni la fenêtre des activités, ni
`/activity` ne changent.

## Le son (`openspec/changes/add-sound-player`)

Le panneau a un seul volume, gardé sur l'appareil (`slp-sound`, `@slopesque/shared/media-wire`) : volume général ×
volume de la page, gain perçu `(v/100)²`. Une **source** (`features/sound/store.ts`) se déclare par `registerSource`
(`id`, `owner` — l'application —, `title`, `detail`, `state`, `audible`, `play()`, `pause()`), change par
`updateSource`, part par la fonction rendue ; le lecteur et le haut-parleur de la bulle ne lisent que le store.

Le son des sites du Navigateur : deux scripts de l'extension (`apps/extension/src/media-hook.js`, monde de la page :
la porte, l'état du cadre, les commandes, avec `media-elements.js` — `play()`, l'`autoplay` même d'un `new Audio()`
jamais inséré, branchés sur le registre `media-registry.js` : les médias gardés, la pause et la reprise, le volume
virtuel, testé par `node --test` sur de faux éléments — et `media-web-audio.js`, regroupés par esbuild ;
`media-bridge.js`, monde isolé : le port vers le panneau),
enregistrés à l'exécution par le service worker (`media-scripts.js`) tant que l'accès à tous les sites est donné,
jamais dans le manifeste ; ils ne font rien hors d'une page de l'extension (`location.ancestorOrigins`). Le panneau
(`features/sound/bridge.ts`) ne garde que les ports de son onglet — sans jamais fermer ceux des autres : un
`port.disconnect()` fermerait le canal pour le panneau de leur onglet aussi, sans le prévenir — et valide chaque message
(`@slopesque/shared` `mediaFrameMessage`) ; un cadre se rattache à son application par son nom (`slp-web`), un
cadre imbriqué par l'arbre des cadres ou son origine. Une source part dès que son port se ferme (le document parti) ou
que son cadre n'a plus rien à jouer ni à reprendre (`media: null` : média retiré, vidé ou en échec). Jamais de
`postMessage`.

Le lecteur YouTube du chat (`openspec/changes/fix-chat-youtube`) : YouTube refuse de jouer sans `Referer`, qu'une page
d'extension n'envoie jamais (« Erreur 153 ») ; le lecteur est donc dans une page du serveur
(`apps/server/src/external/youtube-page.ts`, `/embed/youtube/<id>`, API IFrame, `youtube-nocookie.com`) qui dialogue
avec le panneau par `postMessage` (`@slopesque/shared` `youtube-player.ts`, validé par zod ; la seule exception au
« jamais de `postMessage` » ci-dessus : notre page, pas un site). Un seul lecteur pour le panneau
(`features/chat/video/`) : `ChatVideoHost` le tient hors du message, son bloc passe par `moveBefore` de la place du
message à un parking hors de la vue (la vidéo continue, sans rechargement) ; sa source « Chat · YouTube »
(`source.ts`) ; le volume général par l'API du lecteur, sauf si le crochet tourne dans son cadre (accès à tous les
sites : `lib/site-access.ts`, lu par les composants par `app/site-access.ts`, `useSitesAccess`) — jamais deux fois.

Le panneau gardé par le son (`openspec/changes/keep-panel-alive`) : l'app dit au panneau ce que tient son lecteur
(`features/sound/keep-alive.ts` → `slp-panel-media` au parent, vérifié par sa source comme `slp-panel-close`) ; fermé, le panneau
(`apps/extension/src/panel-core.js`) se cache (`display: none`) au lieu de se retirer tant qu'une source est là, selon
la règle pure `panelLife` (`@slopesque/shared/panel-wire` : sans limite en lecture, 10 min en pause, déchargé sans
source), et se montre tel quel à l'ouverture suivante. Caché ou montré, il le dit à l'app et au service worker par
`runtime.sendMessage` (l'identifiant `&panel=` de son cadre) : l'app vaut alors fermée (`lib/panel-shown.ts`, `away()` :
plus de « vu » pour la bulle de l'icône, la connexion lâchée après 30 s), le service worker pose la note sur l'icône de
l'onglet (`kept-icon.js`). Le délai raccourci des e2e (`slp-dev-keep-ms`) n'existe que dans une build de développement
(`__SLP_DEV__`).

## Le Dessin (`openspec/changes/add-draw-app`)

Le modèle (`packages/draw`, voir plus haut) ne connaît ni le DOM ni Fabric ; `apps/web/src/features/draw/` se coupe en
deux, et `scripts/draw-boundaries.mjs` (le lint du web) garde la frontière : ce que l'éditeur importe, ses hôtes qui n'importent que son entrée, l'adaptateur Fabric lu par quatre fichiers seulement.

**L'éditeur** (`draw/editor/`) est un composant réutilisable : un hôte lui donne un `EditorProfile` (les outils, les
limites, les formats, l'animation, le mixage, les effets, les entrées permises : ce que l'éditeur montre et ce que les
opérations du modèle acceptent ; `FULL_PROFILE` est celui de l'application), un document, ses pas d'annulation gardés
(`past`) et ses blobs, et ses rappels — `DrawEditorProps` dans `types.ts` : `onChange(doc, blobs, past)` après chaque
pas (`past` : les `limits.keptHistory` derniers pas que l'hôte peut garder avec l'œuvre), `onClose` (facultatif : sans
lui, pas de ✕), `onSaveShortcut` (Ctrl+S : l'hôte enregistre, l'éditeur ne sait rien du stockage), des emplacements
`title` (un menu peut y déborder ; caché en étroit), ou `titleMenu` (le nom comme un seul bouton avec son menu, nu,
sans cadre de verre, gardé en étroit : la page du livre) et `send` (le rond « envoyer » de l'hôte), `onMessage`, `kit` (un kit donné reste à
l'hôte : l'éditeur ne le ferme jamais). Un hôte de plus (le livre, `openspec/changes/add-book-app`) ajoute ses parts,
chacune facultative (`host.ts`, gardées telles quelles dans le store, `EditorState.host`) : `marks` (ses repères, peints
par-dessus les calques et aimantés, au niveau du projet), `layerMenu` (sa section du « ⋯ » d'un calque),
`onSelection`, `fonts` (ses polices, après les seize), `rich` (le greffon du texte riche : sa boîte, l'image d'un calque
au repos ; le niveau « Texte » dans `rich/`, ouvert comme une composition, l'habillage remplacé, une écriture = un pas)
`history` (Annuler / Rétablir sont les siens tant qu'il le donne : `history.ts`) et `insert` (les sélecteurs de l'outil
« Insérer », un outil du profil, dans `FULL_PROFILE` comme dans celui d'une page ; sans eux, l'image d'un fichier
seulement, celle de l'éditeur ; le Dessin et le livre y mettent les mêmes, `ROOM_PICTURES` de `features/pickers` : un
sticker du salon et un emoji ; ce qui est choisi entre comme un fichier collé, `import/imports.ts`, placé selon un
`PictureFit` : couvrir la toile, ou un tiers de son petit côté ; une image illisible, `null`, est dite par l'éditeur). Le ton du verre
(`glass`, `onGlassChange` : le bouton de thème) est celui de l'appareil (`Device.glass`, lu par `app/glass.ts`
`useDeviceGlass`), le même pour le Dessin, le livre, le Texte riche et Propositions ; la barre du Texte riche
ouverte dedans porte le même verre (`DocBox` `tone="glass"`). Le bouton de la page (`titleMenu`), en étroit : au-dessus
des outils comme en large tant que la hauteur le permet, à droite des outils quand elle est courte (`is-short`,
`size.ts`). Il rend une poignée,
`DrawEditorHandle` : `document()`, `info()`, `still()` (`box` : une partie de la planche), `animation()` /
`animationWeight()`, `svg()`, `selection()`, `select(ids)` (choisir des calques du niveau ouvert), `write(id)` (ouvrir
un texte à l'écriture), `apply(op, { blobs, gesture })` (une opération du modèle sur le niveau ouvert, un pas ; ses
fichiers avec elle ; les opérations d'un même `gesture` qui se suivent ne font qu'un pas). Il n'importe ni `draw/app/`, ni `app/`
(store, réseau), ni une autre fonctionnalité : une activité de dessin le montera avec son profil et son bouton. Un store
zustand **par instance** (`store/`, donné par un contexte : `useEditor(sélecteur)`) tient l'historique du modèle, la
sélection, l'outil, les options, la frise ; deux éditeurs coexistent. L'historique garde le document **entier** ;
l'éditeur travaille dans un **niveau** (`level` : le projet, ou une composition) et le lit par trois vues
(`store/levels.ts`, leurs crochets dans `store/context.ts`) : `rootDoc` (le document entier : l'hôte, l'export ; sans crochet),
`useLevelDoc` (le niveau ouvert vu comme un document : la frise) et `useFrameDoc` (ce niveau à son image courante, chaque
calque qui évolue à son état — `frameView` — : ce que montre la toile, ce que lisent les outils et les calques). Toute
modification passe par **un entonnoir** (`store/funnel.ts`, l'`apply` du store) : un résultat bâti sur la vue de
l'image passe par `settleFrameEdit` (l'étape, toutes les étapes, le mouvement entier, ou le refus `between`), puis
`withinLevel` (écrit à son chemin, refusé au-delà des calques du niveau et des 40 du projet), puis `growCanvas` ; les
actions de la frise sont bâties sur la vue du niveau (`on: 'level'`), le format sur le document (`on: 'root'`). Chaque
niveau garde son image, sa sélection de frise, sa portée et ses calques choisis (`levels`) ; `enterLevel` /
`leaveLevel` (`store/level-moves.ts` : sortir ajuste le parent, `fitParentTimeline`, en un pas) ; Annuler et Rétablir
emmènent au niveau de leur pas. **L'évolution** a ses pièces dans `motion/` : « Faire évoluer » (le menu d'un calque, la
barre de Sélection) et « Ajouter des images » (sa longueur en secondes ou en images : `LengthField.tsx`, comme
« Enchaîner »), le bandeau (sur une ligne, compact s'il ne tient pas : `oneRow.ts` ; étapes, amorti, sens et tours, mode d'un texte, ✕), les ◆ de
la barre de plage, la pastille d'une modification refusée entre deux étapes, et son chemin sur une étape (le canal
`motion` de l'aperçu : `engine/channels.ts` fond l'aperçu de l'outil et celui de l'évolution en un) ; ses actions
(`motion/start.ts`) sont bâties sur la vue du niveau. Le texte d'une évolution (machine à écrire, fondu) est dessiné
d'après le modèle (`drawnOfShown`, `fabric/drawn.ts`) ; le rendu hors écran suit la recette du niveau (`levelRecipe`,
`fabric/steps.ts`). Les compositions dans l'éditeur sont dans `levels/` : la barre des niveaux (`LevelBar.tsx`, le `Breadcrumb` de `design/` et « ✓ Appliquer », à la place du titre), Échap (`escape.ts` : remonte
quand rien d'autre n'a pris la touche) et le double-clic (`useOpenComp.ts`), le reste du projet (`rest.ts`, pur : les
parties sous et sur la composition, à l'image du parent qui montre la sienne ; `useRest.ts` : leurs images rendues par
`DrawRenderer.bitmap` et données au moteur), la ligne et le menu d'une composition (`CompRow.tsx`,
`CompMenuItems.tsx`, `actions.ts` : « Animer ce calque », « Lecture » : En boucle / Une fois), et la cuisson de ce qui varie dans le
temps (`bake.ts` : le plan du modèle, quelques images pour estimer le poids, la confirmation `BakeConfirm.tsx`, puis
toutes les images, en un pas).

**Le moteur** est derrière une interface : `DrawEngine` (`engine/types.ts`, la vue interactive : `mount`, `show(doc)`,
`mode`, `select`, `preview`, `view`, `on(événements)`…) et `DrawRenderer` (`engine/render-types.ts`, les images hors
écran : `still`, `layers`, `pixels`, `job` — un groupe d'un `RenderJob` du modèle dans sa boîte : une cuisson, une
cellule seule — et `bitmap` : des parties de recettes dans une boîte, le reste du projet). Un seul sens d'écriture : un geste finit dans Fabric → un événement en termes du document →
l'éditeur en fait une opération du modèle → un nouveau document → `show` → Fabric se réconcilie par id et révision de
calque. Le moteur montre la vue de l'image du niveau ouvert (un calque qui évolue replacé d'image en image,
reconstruit quand son genre change) ; un geste de rotation rapporte son angle cumulé (`transformed(changes, turned)`,
`fabric/turning.ts`). Ce qu'il peint autour des calques est dans `fabric/painting.ts` : la planche, le **reste** du
projet autour d'une composition (`rest`, deux images à 30 %), le chemin d'une évolution (`Preview.motion`,
`fabric/motion.ts`), les marques ; une composition est dessinée par le `CompPictures` du kit (`fabric/index.ts`,
`KitCaches.comps` ; sans lui, une boîte vide) : `fabric/comps.ts`, UNE image par composition, sa recette à l'image
qu'elle montre dessinée par `fabric/steps.ts`, à l'échelle où elle est dessinée (lue sur le contexte, arrondie à une
puissance de deux), gardée dans un LRU borné en pixels (`COMP_BUDGET`, 24 Mpx, réglé par `tests/e2e/bench/motion.mjs`)
qui ne chasse jamais une image dessinée récemment ; le rendu hors écran (`fabric/renderer.ts`, ses primitives — objets prêts, toile statique,
encodage — dans `fabric/surface.ts`) dessine les recettes et garde les bandes immobiles d'une image (`fabric/bands.ts`).
Le montage du moteur câble la toile à ses sous-systèmes (`fabric/wiring.ts` : la peinture autour des calques, les
gestes de la sélection, le pointeur). Le calque choisi garde la prise
(`fabric/canvas.ts` : `DrawCanvas`, sa recherche de cible ; `probe.ts` `grabLayer` pour l'outil Points) : appuyer dans
lui, même sous un plus grand, agit sur lui ; ailleurs, le plus haut. Une page de développement, `?draw-lab` (`draw/lab/` : `pnpm
dev` et la construction du kit), monte l'éditeur seul sur un document qu'un script donne : captures et banc d'essai. Le moteur ne modifie jamais le document. `editor/fabric/` est le seul dossier qui importe `fabric`
(`FabricEngine.ts`, `renderer.ts`) ; paper.js (les booléens), à la demande, seulement dans `editor/geometry/`. Les
couleurs du moteur viennent des jetons (`engine/theme.ts`), jamais d'une constante.

**Les outils** sont un registre (`tools/registry.ts`, `TOOLS`) : un fichier par outil exporte un `ToolDef` (`types.ts` :
touche, icône, libellé, groupe — la colonne ou le « ⋯ » —, barre d'options, sa section d'aide, comportement : un mode
du moteur, ou une session `PointerTool` qui reçoit les gestes en coordonnées du document, dessine par `preview` et
applique des opérations par son `ToolContext`). La colonne, le « ⋯ », les raccourcis (`keys.ts`) et l'aide se construisent
depuis ce registre filtré par le profil (`toolsFor`) ; les autres touches sont écrites une fois dans `keymap.ts` (`KEYMAP` : les lignes
que l'aide liste, chacune avec ses liaisons ; `bindFor` en tire la commande). L'aide ajoute à la suite des outils les `HELP_SECTIONS`
(`help/sections.tsx` : une section = un fichier dans `help/sections/` + une ligne ; `when(profil)` la montre ou non) sur
`RulesModal` de `design/game/`. L'habillage (`overlay/` : barres, colonne, couleurs, effets, aide) et les calques
(`layers/`) lisent le même store.

**Les imports** (`editor/import/`) passent tous par l'`apply` du store avec leurs blobs et `budget` : les blobs
entrent dans le même `set` que le pas, et le projet est d'abord pesé contre `limits.projectBytes` du profil (40 Mo
pour l'application) : la mesure est `projectBytes` du modèle (`packages/draw/src/weight.ts`, le JSON du document et
les blobs qu'il référence), la même que celle de l'enregistrement (`storage/store.ts`) ; au-delà, la limite s'affiche
(`Refusal` `bytes`, « Ce projet dépasse 40 Mo. ») et rien n'entre. Un résultat fait en asynchrone (le mixage et la
pixellisation, `layers/mix.ts` ; la cuisson, `levels/bake.ts`) passe par `commitAsync` (`store/commit-async.ts`) :
appliqué seulement si la vue d'où il vient est encore celle du store, avec ses blobs, pesé de même. Ce qui suit un
changement du document (l'image courante et les clés de la frise, le trait choisi : `store/follow.ts`) se calcule
dans le même `set` que lui (`apply`, `settle`, Annuler, Rétablir), jamais par un abonnement qui répare après coup. Un SVG assaini (`svg-purify.ts` : seules des images `data:` PNG, JPEG, WebP ou GIF en base64 passent
dans un lien) est lu en chemins, textes (`svg-text.ts`, police par `fonts/match.ts`) et images (`svg-image.ts`,
gardées par `svg-images.ts`) ; `place-svg.ts` les met en calques : images, vecteur, textes, du bas vers le haut.

**L'application** (`draw/app/`) consomme l'éditeur : `DrawApp` (le point d'entrée du registre des applications),
l'accueil, la fenêtre de création (format, « Animation », fond), `useSaver` (enregistrement automatique : 1 s après le
dernier changement, à `pagehide`, à la fermeture, tout de suite à Ctrl+S et à « Réessayer » ; l'état sous le nom du
projet, `ProjectTitle` ; l'aperçu de l'accueil fait quand on quitte le travail, jamais à chaque enregistrement),
`export/` (la fenêtre d'export : `outputs.ts` — chat,
sticker, emoji, téléchargements —, `send.ts`). Le stockage (`storage/`) : `lib/idb.ts` (notre enveloppe à promesses),
`projectsOf(portée)` (un `ProjectStore` par compte et serveur, ouvert une fois pour la vie du panneau) rend
`DeviceProjects` (une base IndexedDB `slp-draw:<portée>` : `projects` — ce que l'accueil liste et rien d'autre : la
méta et l'aperçu —, `docs` — le document, lu à l'ouverture seulement —, `blobs`, `history` — les 10 derniers pas
d'annulation, un enregistrement par pas, différences encodées par `@slopesque/draw` `kept-history.ts` —) ou, quand IndexedDB manque ou refuse,
`MemoryProjects` (le même contrat, dit clairement) ; `rules.ts` : 10 projets, 30 jours après la dernière ouverture,
40 Mo ; l'entretien `housekeep.ts` (déclaré dans le registre des applications, lancé au chargement des applications,
Dessin ouvert ou non, sur **toutes** les bases `slp-draw:*`) reste un petit morceau qui ne charge ni l'éditeur ni
l'application.

**Ouvrir Dessin d'ailleurs** : `features/apps/open.ts`. Une application déclare le type de sa demande en augmentant
`AppRequests` (Dessin : `draw/app/request.ts`, `DrawRequest` — l'image, l'angle, le nom, `back`) ; `openApp(id,
demande)` la met en attente **en mémoire** et lance l'application, qui la prend par `useAppRequest(id, prendre)` à son
montage ou aussitôt. L'utilisent : la visionneuse et le Texte riche pour Dessin (`openInDraw`, son crayon et
« Modifier dans Dessin »), le chat pour le Navigateur (un lien), Stickers et emoji, Propositions, le Texte riche. Une demande peut porter un `ReturnPath`
(`label`, `icon`, `deliver(fichier)`) : la sortie mise en avant de la fenêtre d'export (« Répondre à Léa avec ce
dessin », « Remplacer l'image du document »), gardée avec le projet que la demande a créé.

**L'animation** : une frise par niveau — le projet, chaque composition — (`packages/draw/src/anim/` : admission,
plages, tampons, la recette d'une image `frameRecipe` / `levelRecipe`, récursive — une composition y est sa recette à
l'image qu'elle montre, `compFrameAt` —, l'état d'un calque à une image `layerAt` — l'**évolution** : calculée, jamais
stockée, au temps entre deux étapes, `ease.ts` (six amortis), `colour-mix.ts` (OKLab, prémultiplié), `rotation.ts` (un
sens et des tours, aucun plus court chemin), `match.ts` (l'appariement des tracés), `text-motion.ts` (Compteur, Machine
à écrire et sa révélation, Fondu en deux dessins, Brouillage), `interpolate.ts` ; la **vue de l'image** `frameView`,
que l'éditeur modifie, et `settleFrameEdit` qui range le résultat (à l'étape, à toutes, au mouvement entier entre deux,
ou le refus `between`) ; les étapes qui suivent la frise (`motion-frames.ts`, `motion-boomerang.ts`) ; les opérations
dans `ops/motion.ts` (`startMotion`, `addMotionFrames`, `setPassage`, `moveStep`, `stopMotion`) —,
et les multiplexeurs WebP animé `webp-mux.ts` et APNG `apng-mux.ts`, octets en entrée et en sortie). Côté web (`editor/anim/`) : décoder
(`decode.worker.ts` : `ImageDecoder` dans un worker du bundle, un par décodage), `FrameSources` (les `ImageBitmap` des
images sources), `CellCache` (`fabric/frames.ts` : le LRU d'une quinzaine d'images composées, partagé par le moteur et
le rendu), `useFrameThumb` (les miniatures de la frise), `upkeep.ts` (aplatir à 32 tampons, redevenir fixe : un seul
travail que le modèle demande, `cellJob` — les cellules à rendre, prises par `applyCellJob` —, fait dans le pas qui le
cause ; chaque cellule est un `RenderJob` à elle (`cellRender` : sa base et ses tampons à la taille de son calque, sans
sa transformation, son opacité, son masque ni ses effets), rendu en PNG par `DrawRenderer.job` comme une cuisson : un
seul chemin de rendu). Encoder : chaque image en WebP (ou en PNG) fixe puis le
multiplexeur WebP animé (ou APNG, un téléchargement seulement) ; le GIF par gifenc dans `gif.worker.ts` (palette
commune, transparence d'un bit), tramé par défaut (Floyd–Steinberg, `dither.ts`, l'interrupteur « Tramage »), avec une
barre de progression ; tout part de `DrawRenderer.still({ frame })` / `pixels`. Aucun WASM ni worker `blob:` (la CSP de l'extension).

### Ajouter un outil au Dessin

1. `editor/tools/<outil>.tsx` : exporter un `ToolDef` (`id`, `label`, `icon`, `group`, `keys`, `defaults`, `look`, `Options`, `engine` —
   `pointer` et une session `PointerTool`, ou un mode du moteur —, `attach` pour ce que l'outil garde en ligne avec
   l'éditeur tant que le profil l'a, `help`), les opérations restant dans `packages/draw/src/ops/`
   (pures, avec leurs tests).
2. Une ligne dans `TOOLS` de `tools/registry.ts` (l'ordre est celui de la colonne), son identifiant dans `TOOL_IDS`
   (`packages/draw/src/profile.ts`, d'où `ToolId` et `FULL_PROFILE`) : un profil sans lui ne le montre pas.
3. Au besoin une icône (`design/primitives/icons-draw.tsx`, sa démonstration dans `?kit`) et une section dans
   `help/sections/` avec sa ligne dans `HELP_SECTIONS`. La colonne, l'aide et les raccourcis suivent seuls.

## Ma Petite Histoire (`openspec/changes/add-book-app`)

Le modèle (`packages/book`) ne connaît ni le DOM ni le stockage ; `apps/web/src/features/book/` est l'application,
chargée à la demande par le registre des applications (`features/apps/registry.ts` : `load` et `housekeep`).

- **Le stockage** (`storage/`, entrée `storage/index.ts`) : un arbre de fichiers par portée (serveur et compte),
  `book/<portée>/projects/<id>/` — `book.json` (le squelette), `pages/<id>.json`, `assets/<sha256>.<ext>`,
  `thumbs/`, `versions/<id>/`, `render-cache/` (les images rendues, `<page|spine|endpaper>.<cible>.<empreinte>.<ext>`,
  écrites sous le verrou seulement, jamais dans le `.mph`, `render-cache.ts`) — sur OPFS (`opfs-tree.ts`), sinon IndexedDB (`idb-tree.ts`), sinon la mémoire seule
  (`memory-tree.ts`, dit à l'accueil) ; `openBooks` choisit. Un index IndexedDB (`index-db.ts`, `book-index.ts` :
  `slp-book:<portée>`) tient le résumé de chaque livre (`meta.ts`, `ProjectMeta`, relu par son schéma) : l'accueil ne lit aucun livre, l'index se refait depuis les fichiers
  s'il manque. `TreeBooks` (`books.ts`, contrat `BookStore` de `store.ts`) : créer, ouvrir (verrou `navigator.locks`
  par livre, `lock.ts` : un second panneau l'ouvre en lecture seule), pages et médias écrits par l'empreinte, versions
  (`versions.ts` ; `readVersion` lit une version entière, son squelette et ses pages, pour la lire), ménage des médias qu'aucune page ne cite (`sweep.ts`), `.mph` (`mph-zip.ts` : écrit
  par `lib/zip.ts`, lu par fflate, sans worker : la CSP). Ses erreurs sont des `StorageError` à phrase française (le
  disque plein dit à part : `lib/storage-error.ts`).
- **L'application** : `BookApp.tsx` → `Library.tsx` (l'accueil ou le livre ouvert, gardé dans la mémoire de
  l'application : `memory.ts` ; ce que fait l'accueil — créer, copier, importer, télécharger, supprimer, fermer — :
  `useLibraryActions.ts`) ; `home/` (l'accueil, ses cartes, filtres, « Nouveau livre », Paramètres),
  `session/` et `studio/` (un livre ouvert et l'atelier, voir plus bas), `parts/` (les pièces que partagent l'accueil,
  l'atelier et « Terminer » : le choix de la reliure `BindingChoice.tsx`, le bruit de page `PageTurn.tsx`, l'écoute
  d'un son `useListen.ts`), `page/` (l'hôte de l'éditeur du Dessin sur une page : `PageHost.tsx`, au profil
  `BOOK_PAGE_PROFILE`, ses repères, la section « Livre » du « ⋯ » d'un calque, le greffon du texte riche `text.tsx` —
  la boîte `DocBox` du Texte riche à la taille du calque, au zoom de la page, ce que dit l'ajustement —, les polices du
  livre `fonts.ts`), `raster/` (l'image d'un calque texte riche : une file, `queue.ts`, une scène hors de la vue montée
  par l'atelier, `RasterStage.tsx`, notre propre sérialiseur `serialize.ts` — styles calculés, images et polices en
  `data:`, SVG `foreignObject` dessiné sur un canvas), `settings.ts` (les Paramètres, par portée, dans `localStorage`, relus par leur schéma : illisibles, les valeurs par défaut), `backup.ts` (le `.mph`
  téléchargé, la sauvegarde automatique par `chrome.downloads`, permission facultative), `housekeep.ts` (le ménage
  du registre : la pastille quand un livre attend une sauvegarde ou expire bientôt, sans ouvrir l'application).
- **Un livre ouvert** (`session/`) : `createSession` (`live.ts`) donne la séance d'un livre — ce sur quoi
  travaillent l'atelier, « Terminer » et « Publier » ; elle n'importe aucun de ces écrans (règle 10 de
  `book-boundaries.mjs` : les tests d'une sortie ouvrent une séance, jamais l'atelier) ; l'atelier y ajoute ce qu'il
  montre. Elle tient l'état zustand d'un livre ouvert (`state.ts`, contexte `StudioProvider` / `useStudio`), les
  fichiers du livre montrés hors d'une page (`assets.ts` : l'image d'une garde, une police importée), les alertes
  « Contrôlé » (`checks.ts`) et les pages telles que les lit le contrôle d'impression (`stored-pages.ts`), les pages lues à la demande autour de la page ouverte et oubliées loin d'elle
  (`pages.ts`), l'écriture une seconde après le dernier changement et en quittant (`saver.ts` : les pages, puis le
  squelette ; ses pas d'annulation gardés dans une limite d'octets), la structure (`structure.ts` :
  insérer, copier, retirer, déplacer) et son historique, où entrent aussi les changements des sons (`history.ts` :
  annuler, rétablir ; Ctrl+Z / Ctrl+Y dans la liste des pages et l'onglet Sons, `pages/StructureHistory.tsx`), les miniatures faites hors de la vue (`thumbs.ts` : la cible de rendu
  `thumb`, par le moteur de l'atelier dont les images sont déjà décodées ; le seul chemin des miniatures, gardées par
  le magasin à l'empreinte de leur page et lues par la liste des pages, l'accueil, les versions et l'aperçu ; à
  l'ouverture d'un livre modifiable, les pages dont la miniature ne montre pas le contenu — le panneau fermé avant
  qu'elle soit faite, un livre fait ailleurs — sont lues une à une en tâche de fond et rattrapées, écrites sans rien dire ni dater le livre).
- **L'atelier** (`studio/`, un écran chargé à l'ouverture d'un livre ; dans le livre, seuls ses propres fichiers et
  ceux de premier niveau l'importent) : `Studio.tsx` ouvre le livre (verrou, réparation, ménage) et sa séance ; `StudioView.tsx`
  dispose la barre du livre (`bar.tsx`, versions `versions/`) et le corps selon les gabarits d'`AppFrame` (large :
  colonnes des pages et des propriétés ; normal et étroit : bande et tiroir ; bas : la bande repliée) ; `pages/` (la
  liste par planches, son menu — clic droit, Maj+F10, son « ⋯ » —, le déplacement : pointeur, Alt + flèches, appui long
  puis glisser au doigt), `props/` (Page · Livre · Sons · Impression, l'élément choisi, le fond),
  `sounds/` (l'onglet Sons et les sons de l'onglet Page : la liste des sons, leur écoute et leur « ⋯ », la fenêtre
  d'import — lecture, type deviné, qualité, compression dans le worker de l'encodeur, annulable ; aussi « Remplacer »
  et « Qualité » —, la frise par planche — ce qu'elle montre vient de `friezeOf` de `packages/book`, un repère posé en
  choisissant un son puis en touchant une page, ou porté par le pointeur (`drag.ts`), déplacé par ← →, retiré par ✕ ou
  Suppr —, les deux emplacements et « On entend » de l'onglet Page ; chaque changement passe par les règles du plan,
  `sound/edit.ts` de `packages/book`, et fait un pas de l'historique de la structure), `EditorPane.tsx` (un éditeur à la fois, une `key` par page), `actions.ts` (ce que l'atelier change d'une page : par la
  poignée de l'éditeur quand elle est ouverte, dans son contenu sinon), `cover/` (tranche, gardes). « Voir le livre »
  (le bouton de la barre — le seul —, Ctrl+Entrée, Tab sur la page) ouvre l'aperçu sur la page ouverte
  (`Preview.tsx`) ; la fermeture revient sur la page montrée, « Éditer cette page » sur la page visée. Ses images
  viennent d'un `BookRenders` de l'atelier, prévenu de chaque page changée (`session/renders.ts`), ses miniatures de
  `thumbs.ts`. « Ouvrir en lecture » d'une version la montre de même, en lecture seule (sans « Éditer cette page »),
  par un pipeline à elle sur les pages de la version, puis la fenêtre des versions revient.
- **Le rendu des pages** (`render/`, entrée `render/index.ts`, pour l'aperçu, les miniatures et chaque export) :
  `BookRenders` (`renders.ts`) donne l'image d'une page, de la tranche ou des pages de garde pour une cible
  (`packages/book` `render/targets.ts` : écran 2048 ou 3072 en WebP 0,90, EPUB 1600/2048, PDF écran ~200 dpi,
  impression à 300 dpi avec le fond perdu, miniature 256 ; la tranche et les pages de garde sont les petits dessins de
  `cover/`, ceux que l'atelier règle ; `render/paper.ts` : le papier blanc sous une page sans fond), depuis le cache — mémoire (`memory.ts`), puis `render-cache/` du livre — par l'empreinte du
  dessin et de la cible (`render/render-key.ts`), sinon rendue hors écran par le moteur du Dessin
  (`raster.ts` : `createFabric()`, `still({ box })`, jamais un éditeur monté ; une couche riche au repos = son image),
  une à la fois par ordre d'urgence (`queue.ts` : la planche vue d'abord). Une page éditée (`edited`) est rendue de
  nouveau 500 ms après son dernier changement, en petit puis en grand, et les écouteurs prévenus.
- **L'aperçu et l'animation d'accueil** (`preview/`, seuls hôtes du moteur 3D, `@slopesque/book-reader` importé à la
  demande : `reader.ts` ; un moteur qui ne se charge pas, ou qui échoue, le dit à la place de l'aperçu seulement :
  `PreviewBoundary.tsx`) : `BookPreview` (« Voir le livre », sur tout le volet ; ses props : le livre, ses images
  `BookRenders`, ouvert ou non, la page, les miniatures, les octets des sons, `onEdit` — absent : rien à éditer —,
  `onClose`) garde son moteur chargé et en pause
  entre deux ouvertures, en refait un quand la forme du livre change (`Stage.tsx`, une toile par moteur) ; les textures
  viennent du pipeline (`source.ts` : la miniature d'abord, puis l'image), une page modifiée remplace sa texture ;
  sans WebGL 2, les pages côte à côte (`FlatSpread.tsx`). Échap le ferme avant le panneau, Ctrl+Entrée et Tab sur le
  livre aussi (`keys.ts`, `hooks.ts` : attrapés en premier et marqués traités). Le son (`Sound.tsx`) : le moteur audio
  attaché au moteur (`attachAudio`, sur la sortie `bookOutput()`, sans reprise au retour), lancé à l'ouverture, libéré
  à la fermeture ; sa commande (`mountSoundControl`, `@slopesque/book-reader/control.css` dans `app/styles.ts`) dans
  l'en-tête de l'aperçu ; la source du lecteur de l'en-tête par `useBookSound`. `Welcome.tsx` : l'animation d'accueil,
  le livre de démonstration du moteur, une fois par vie du panneau, au-dessus de l'accueil déjà monté. Le mode test du
  moteur (`window.__MPH_TEST__`) : la version de développement seulement, demandé par `slp-book-test` dans
  `localStorage`. En développement, « Nouveau livre ▾ » offre un « Livre d'exemple » (un livre dessiné, `@slopesque/book/fixtures`) ; le labo (`?book-lab`) ouvre un
  `.mph` et ce livre dessiné par le même pipeline.
- **Les sons** : la frise est pure (`packages/book/src/sound/`, sans zod par `@slopesque/book/sound` : l'ambiance
  d'une page, « Silence » compris, les sons d'une planche — en paysage la page de droite l'emporte —, la file de 3
  effets sans doublon, le `ManifestSound` d'un livre ; pour l'atelier, `sound/edit.ts` — un repère posé, déplacé,
  retiré, un son ajouté ou changé, jamais contre l'invariant 8 — et `sound/frieze.ts` — ce que montrent la frise et
  l'onglet Page) ; le moteur les joue (`packages/book-reader/src/audio/` :
  `attachAudio` reçoit le contexte et la sortie de l'hôte — `bookOutput()` dans le panneau, sur `lib/sound-output.ts`
  — ou crée le sien dans le lecteur autonome ; une voix par ambiance en boucle et ses fondus, le bus des ambiances
  atténué pendant un effet, le bruit de page ; rien avant le premier geste ; la pause quand plus personne ne regarde ;
  en mode test un mélangeur virtuel sur l'horloge du moteur, lu par `getAudio()`). L'évènement `place` du moteur dit
  les pages entendues, une fois la planche posée. Dans le panneau, `features/book/sound/` : `decodeSound` (le
  navigateur décode et rééchantillonne à 44,1 kHz) puis `encodeSound` (LAME en WebAssembly dans `encode.worker.ts`, le
  `.wasm` chargé par le worker seul, séparé, sa licence LGPL à côté : `lame/`, rangés tels quels par
  `vite.config.ts` ; la CSP de l'extension permet `'wasm-unsafe-eval'`, `apps/extension/AMO-REVIEW.md`) ; la source
  du lecteur de l'en-tête (`useBookSound` : un seul son de livre à la fois, en pause quand le panneau s'en va ou
  qu'une autre application passe devant).
- **Les téléchargements** (`export/`, entrée `export/index.ts`, chargé à la demande) : tout se fabrique dans le panneau
  à partir de ce qu'écrit `packages/book` — l'EPUB (`packages/book/src/epub/` : le modèle des pages — son épine suit
  les planches du livre (`spreadFaces` de `spreads.ts`, comme les planches du PDF écran), les deux gardes comprises,
  une seule image pour les deux —, leur côté, leur cadre et la taille de leur image, leurs mots cachés et leurs sons,
  puis XHTML, `nav.xhtml`, `package.opf` ;
  `export/epub.ts` le zippe par `lib/zip.ts` au fil des pages rendues, `mimetype` d'abord, non compressé), le PDF
  (`packages/book/src/pdf/`, entrée `@slopesque/book/pdf` : l'écrivain en flux, une page écrite puis lâchée avant la
  suivante, boîtes `MediaBox ⊇ BleedBox ⊇ TrimBox`, JPEG passés tels quels, profil sRGB écrit d'après la norme ; les
  pages des trois PDF planifiées avant le rendu par `pdf/layout.ts` — écran, page à page ou en planches ; imprimeur,
  l'image de la cible `print` sur la `BleedBox` ; couverture d'un seul tenant, `cover/print-cover.ts` — ;
  `export/pdf.ts` l'importe à la demande, `export/pdf-outputs.ts` en fait les trois fichiers). Un fichier est fait de morceaux de `Blob` (`export/parts.ts`), avec sa
  progression et un arrêt (`AbortSignal`) qui ne laisse rien. Les pages rendues viennent de la chaîne de rendu.
  Le cœur commun au HTML, à l'archive du site et à la publication : `export/build.ts` `buildBook` fait une fois les
  fichiers d'un livre — ses textures (pleine et 512 px, par page, tranche et gardes), ses sons, chacun nommé par son
  SHA-256 —, son manifeste (`BookManifest`, validé) et son empreinte de build (`bookBuildHash`) ; `export/html.ts` en
  fait le fichier HTML unique (le lecteur IIFE en `?raw` par `reader-files.ts`, les fichiers en `data:`) ou l'archive
  du site (`bookPage` en mode `files`, zippée) ; `export/outputs.ts` relie chaque sortie à la chaîne de rendu. Les
  poids annoncés avant de fabriquer sont estimés par `packages/book` (`render/estimate.ts`, `outputWeights`).
- **« Terminer »** (`finish/`, chargé à la demande par l'atelier) : une fenêtre en deux étapes, « 1 · Présentation »
  (le fond, ses réglages, l'ouverture, les boutons, la description du lien, à côté du livre en petit, vivant :
  `BookPreview` en `inset`) et « 2 · Sorties » (`Outputs.tsx` : les cinq sorties, leur poids estimé, celle choisie
  sous la liste ou à sa place sous 600 px). Elle donne aux sorties ce qu'elles lisent (`context.ts` : la session, le
  magasin, la chaîne de rendu, les changements écrits avant de fabriquer, le fichier enregistré, `amend` qui note une
  sauvegarde ou une publication sans rendre le livre « modifié depuis ») ; `making.ts` fabrique un fichier avec sa
  progression, son « Annuler » et une version gardée par sortie (« EPUB du 14 déc. »).
  EPUBCheck (`scripts/epubcheck.mjs`, version et empreinte figées) valide les EPUB des fixtures dans les tests du
  web ; sans Java, un `pnpm check` local le saute et le dit, la CI jamais.
- **La publication** (`publish/`, entrée `publish/index.ts`, sortie « Publier en ligne » de « Terminer ») : ce que dit
  `hello.books` (gardé par `app/store.ts` : domaine, durée, poids, quota ; rien d'écrit dans l'extension) et pourquoi la
  sortie est grisée (`hosting.ts`) ; le nom de l'adresse plié et jugé par le modèle, puis `book:check-name` après une
  pause de frappe (`useNameCheck.ts`) ; l'envoi (`flow.ts`) : les fichiers de `export/` `bookFiles`, le poids comparé
  avant tout, `book:get-ticket`, le manifeste en HTTP (`upload.ts`, `X-Ticket`) qui rend les empreintes manquantes,
  ces seuls fichiers un par requête, le `commit` (fichiers encore manquants renvoyés, nom pris dit), un ticket expiré
  redemandé une fois ; annulable, et repris sous l'identifiant du premier ticket (`usePublishing.ts`) ; en ligne,
  l'état du livre écrit sans « modifié depuis » (`finish.amend`) et une version « Publié le … » ; le partage
  (`Share.tsx` : lien, `QrCode`, « Envoyer le lien dans le chat », envoyé par `book:send`) ; « Mes livres en ligne »
  (`useMyBooks.ts` : `book:list`, « Prolonger », « Retirer… », l'état des livres de l'appareil suivi par
  `BookStore.setPublish`). Supprimer de l'accueil un livre en ligne le retire d'abord (`withdrawBook`).
- **La carte d'un livre dans le chat** (`chat-line.tsx`, déclarée par `registerChatLine`, chargée avec le panneau par
  `app/chat-lines.ts` : légère, rien de la publication ni du moteur ; ses styles `book-chat.css`) : un message `book`
  dont le serveur écrit et tient les données ; la couverture, « auteur · N pages », la fin en pastille (le ton d'attente
  à trois jours ou moins), « Lire » (le menu des liens du chat), « Copier le lien » (`CopyLink.tsx`, partagé avec la
  publication) ; hors ligne, ou sa fin passée à l'horloge du serveur, ni couverture ni bouton.
- **Le contrôle d'impression** (`print-check/` du web, sur `packages/book/src/print-check/`) : l'onglet Impression
  des propriétés (`PrintCheckSection.tsx` : « Cette page », ses alertes et leurs corrections, appliquées par la poignée
  de l'éditeur en un pas d'annulation ; « Tout le livre », les lignes de sa reliure d'abord — `BindingAlerts.tsx`, sur
  le chemin de l'imprimeur seulement —, puis chaque page à vérifier), le point d'une page dans la liste
  (`PrintDot.tsx`, sa couleur par niveau : `level.ts`), « Contrôlé » (la clé d'une alerte, gardée par la session) et le
  rapport du livre (`report.ts`), lu aussi par le rapport d'impression avant le PDF imprimeur (`finish/PrintReport.tsx`).
  Jamais un blocage.
- **Le moteur de lecture** (`packages/book-reader`, add-book-app) : un seul moteur three.js (0.170.0, épinglé et
  embarqué), sans React ni zod, pour l'aperçu et l'animation d'accueil (son entrée ESM `.`), le livre téléchargé ou
  publié (le lecteur autonome, IIFE : `src/standalone/`, son repli 2D sans WebGL 2, `#page-N`, « Partager » sur la seule
  page publiée : un menu de liens vers les pages de partage des services, rien d'autre chargé) et le labo (`./lab`) ;
  `./demo` dessine ses propres livres. Des modèles purs, testés sans GPU — `curl/` (la courbure et sa copie GLSL,
  vérifiées égales), `interaction/` (la machine des gestes), `turns/` (les feuilles qui tournent), `motion/`, `camera/`,
  `textures/` (les niveaux de détail : ce qui peut entrer en vue en un tour est en pleine définition), `book/` (le
  manifeste lu, les planches) —, à part de la scène three (`scene/` : les trois reliures, matériaux, lumière, fonds,
  post-traitement) et de la boucle (`engine/` : `BookEngine`, rendu à la demande, perte de contexte, qualité
  adaptative ; le mode test `window.__MPH_TEST__`, posé seulement avec `test: true`, sur l'horloge du test) ; le son
  (`audio/`). Le préréglage par défaut (`presets/default.json`) est résolu sans les schémas : du modèle, seulement ses
  types et ses sous-chemins sans zod. Sa construction (`tools/build.mjs`) écrit `dist/esm/`, `dist/reader.iife.js`,
  `dist/reader.css` et `dist/reader.json` (empreinte, versions du manifeste lues, tailles gzip) et échoue quand le
  moteur ou le lecteur dépasse 250 Ko gzip, perd la licence de three.js, ou quand le lecteur perd la mention des icônes
  de marque (Simple Icons, CC0) ou nomme le jeu (`tools/built.mjs`). Le serveur ne lit que
  ces fichiers construits (son image n'a qu'eux, `BOOKS_READER_DIR`) ; le web importe le moteur à la demande.
- **Le labo** (`lab/`, `?book-lab`, en `pnpm dev` et dans la construction du kit seulement, jamais dans l'extension) :
  le moteur sur les livres de démonstration — relié, agrafé ou dos carré collé, chaque forme —, sur un livre exporté
  (`.html`, `.json`) ou un projet `.mph` passé par le rendu des pages, son préréglage réglé en direct (Tweakpane),
  ses aides de débogage, ses scénarios rejouables et ses contrôles (`@slopesque/book-reader/lab`), que pilotent les
  étapes `lab*` de la suite e2e du livre.
- **Les frontières** (`scripts/book-boundaries.mjs`, contrôle 20 de `check-source`) : three.js n'est jamais importé
  par le web, seulement par `@slopesque/book-reader` ; le moteur de lecture seulement depuis `preview/`, `export/` et
  `lab/` (et sa feuille `control.css` par `app/styles.ts`) ; la bibliothèque qui rend du DOM en image seulement dans
  `raster/` ; `page/` n'importe ni l'aperçu, ni l'export, ni la publication, ni le stockage ; `storage/`, `export/`,
  `publish/` s'importent par leur `index.ts` (le ménage `housekeep.ts` lit le seul index, `storage/index-db.ts`) ;
  fflate seulement dans `storage/`, `export/` et `lib/zip.ts` ; l'encodeur MP3 (son worker, son `.wasm`) seulement
  dans `sound/` ; l'écrivain PDF seulement depuis `export/`, par un `import()` ; hors du dossier, seulement ses
  fichiers de premier niveau (et `lab/` par l'entrée de développement `main.tsx`) ; l'atelier est un écran que
  n'importent que ses fichiers et ceux de premier niveau du livre, la séance `session/` n'importe aucun écran. Fabric et paper.js restent derrière
  les frontières du Dessin, l'éditeur du Texte riche derrière ses deux entrées.
- **Le morceau d'entrée** (`scripts/book-weight.mjs`, contrôle 21) : aucun fichier que l'entrée du panneau
  (`main.tsx`) atteint par des imports statiques n'importe le moteur ni three ; le livre se charge par un `import()`.
  Le poids du moteur et du lecteur autonome est vérifié par leur propre construction (plus haut).

## Vérifier

```sh
pnpm check                                   # types, lint (ESLint, contrôles de source, tailles, migrations), tests
pnpm db:check                                # le schéma du serveur a sa migration (drizzle-kit dans une copie de drizzle/)
pnpm build && pnpm --filter @slopesque/e2e e2e   # bout en bout ; E2E_PORT=… pour un autre port, E2E_DOM=<dir> pour
                                             # garder le DOM de chaque capture (comparer avant / après)
pnpm --filter @slopesque/e2e kit             # une capture par section de la page ?kit (clair, sombre)
pnpm --filter @slopesque/e2e visual …        # preuve visuelle (tests/e2e/README.md)
node tests/e2e/book.mjs --only <étape>[,…]   # des étapes seules de la suite du livre (de même draw.mjs), après pnpm build
node tests/e2e/all.mjs --set smoke           # le court passage du livre de la CI ; la suite entière avant chaque release
node apps/web/scripts/epubcheck.mjs install  # EPUBCheck figé, pour ses tests (Java requis ; sans lui, sautés et dit)
pnpm --filter @slopesque/e2e home-book       # le livre d'accueil de l'hôte des livres refait (après pnpm build)
```

Les captures de `tests/e2e/shots/` se comparent à la référence locale `tests/e2e/.baseline/` (non versionnée) ; la
preuve qu'un changement ne bouge aucun pixel (mêmes DOM rendus avec l'ancienne et la nouvelle CSS, ou nouvelle passe
comparée à la référence hors du bruit) : `tests/e2e/README.md`.
