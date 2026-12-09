## Context

Le fil, c'est ce que le serveur et l'extension se disent : les intentions (client → serveur, Socket.IO avec accusé),
les évènements (serveur → client), la poignée de main, la route `POST /api/unread`, et les messages entre les scripts
de l'extension, l'application et la page du lecteur YouTube. Tout est déclaré dans `packages/shared` :
`src/protocol/**` (un fichier par domaine, réunis dans `intents.ts`), `server-events.ts`, `panel-wire.ts`,
`media-wire.ts`, `media.ts`, `youtube-player.ts`, `unread.ts`. Deux instantanés le figent : `protocol.test.ts.snap`
(les noms des intentions, le JSON Schema de chacune, les exports, les constantes) et `protocol-views.test.ts.snap` (les
vues, évènements et réponses). Les états des jeux de cartes sont ceux des moteurs (`Tdc`, `Tarot`, `Holdem`,
`Coinche`), envoyés tels quels par place.

L'inventaire fait pour ce changement (2026-12-08, branche `refactor/arch-004` au commit 13164cb) compte 87 intentions,
7 évènements Socket.IO, 13 types d'évènements du salon et 4 du canal des Propositions, environ 60 interfaces de vues,
et les messages de l'extension. La plupart des noms suivent déjà une même façon de faire, que personne n'a écrite ; les
écarts viennent de domaines écrits à des moments différents (annexe : l'inventaire de ce qui ne change pas).

Le protocole 2 n'est pas publié : l'extension 0.1.0 (protocole 1) est refusée à la connexion, et la 0.2.0 part avec
`--min-extension` (`update-protocol-v2`, décision 8 : « les changements de ce changement restent dans le protocole
2 »). Aucun client publié ne parle donc ces noms : seuls le serveur et l'extension construits ensemble.

## Goals / Non-Goals

**Goals :**
- Une convention écrite, courte, vérifiable par un test, qui suit ce que fait déjà la majorité des noms.
- Chaque nom du fil conforme, avec le moins de renommages possible ; la table complète des renommages.
- A4-81 (`mentions` et `participants` d'un document obligatoires) et A4-102 (`authorEdge`, en base aussi).
- Aucune spec qui contredise le code après la phase B.

**Non-Goals :**
- Changer une forme ou un comportement : un renommage garde le type, le sens et les valeurs (A4-81 seul rend deux
  champs obligatoires).
- Renommer ce qui est gardé sur l'appareil ou par l'extension, le vocabulaire des jeux de cartes, le document riche,
  les clés de catalogue, les colonnes SQL (décision 6).
- Les commandes de la console d'admin (`accounts:find`, `decks:delete`…, `ADMIN.md`) : une interface en ligne de
  commande, pas le fil.
- Les routes HTTP (`/api/media`, `/api/unread`, `/media/:id/download?as=`, `/embed/youtube/:id`) : déjà des noms
  minuscules, inchangées.

## Decisions

### 1. Deux phases, et la phase B après les lots web

La phase A (ce commit) ne touche que `openspec/` : la convention, la table, les tâches. La phase B renomme, une fois
fusionnés les autres lots web d'ARCH-004 dans `refactor/arch-004`, pour que le renommage porte sur le code final et ne
crée pas de conflit avec chaque lot. Le compilateur trouve chaque usage (`IntentName`, `IntentResults`,
`ServerEvents` sont typés) ; restent les chaînes non typées (`@SubscribeMessage('…')`, tests, e2e, scripts de
l'extension), que la phase B cherche par la table.

### 2. La convention

Chaque règle dit d'où elle vient : la majorité des noms actuels. Les exemples sont les noms **après** renommage.

#### 2.1 Une intention : `domaine:verbe[-complément]`

- En minuscules ; le domaine, puis `:`, puis un **verbe** de la liste fermée (2.3), suivi au besoin d'un complément en
  kebab-case qui dit sur quoi il porte quand le domaine a ce verbe pour plusieurs choses (`chat:send-image`,
  `cards:set-deal-mode`, `deck:get-ticket`). Majorité : une soixantaine d'intentions sur 87 sont déjà `domaine:verbe`.
- Rejeté : un nom (`cards:bots`, `disk:rules`) pour « régler ce réglage ». C'est la forme d'une vingtaine d'intentions, mais le
  nom seul ne dit pas l'action (« lister les robots ? en ajouter ? ») et la même forme servait aussi à envoyer
  (`chat:media`), à lire (`chat:history`, `gif:trending`) ou à annoncer (`tarot:chelem`). Un verbe toujours en tête se
  vérifie par un test (décision 9).
- Le `:` n'appartient qu'aux intentions : un évènement n'en a jamais (2.4).

#### 2.2 Les domaines : au singulier

Un domaine est un **nom au singulier** (`room`, `account`, `chat`, `deck`, `proposal`, `sticker`, `score`…) ou la
**clé d'une activité ou d'un jeu** telle que son catalogue la dit (`cards`, `disk`, `wheel`, `tarot`, `holdem`,
`coinche`). Le domaine est ce sur quoi l'intention agit : envoyer un sticker dans le chat est `chat:send-sticker` ;
garder la liste de mes salons est `account:set-rooms`. Les mots invariables le restent (`emoji`, `media`,
`palmares`). Majorité : 26 domaines sur 29 ; `decks:` et `rooms:` passent au singulier, `game:reset` (le classement
de l'activité) devient `score:reset`.

Domaines (liste fermée, étendue par le changement qui ajoute un domaine) : `account`, `activity`, `cards`, `chat`,
`coinche`, `credit`, `deck`, `disk`, `doc`, `effect`, `emoji`, `gif`, `holdem`, `host`, `kick`, `media`, `palmares`,
`photo`, `poll`, `profile`, `proposal`, `room`, `score`, `sticker`, `table`, `tarot`, `vote`, `wheel`.

#### 2.3 Les verbes : une liste fermée, un sens chacun

Un sens, un verbe ; un verbe, un sens. Un nouveau verbe s'ajoute ici, avec son sens, par le changement qui en a
besoin.

| Verbe | Sens | Intentions |
|---|---|---|
| `check` | dire si une chose existe et dans quel état (une clé de salon, un code) | `room:check`, `account:check` |
| `get` | lire une chose, ou obtenir ce que le serveur délivre (un ticket d'envoi) | `proposal:get`, `media:get-ticket`, `deck:get-ticket` |
| `list` | lire une liste, ou une page d'une liste | `proposal:list`, `deck:list`, `deck:list-room`, `chat:list`, `palmares:list`, `gif:list-trending` |
| `search` | chercher par un texte | `gif:search` |
| `export` | lire tout, pour un fichier | `proposal:export` |
| `join` / `leave` | prendre part à / quitter (un salon, une table, une manche) | `room:join`, `room:leave`, `table:join`, `table:leave`, `disk:join` |
| `send` | envoyer aux joueurs du salon ce qui s'affiche aussitôt et ne se suit pas (un message du chat, un effet) ; répond `null` | `chat:send`, `chat:send-image`, `chat:send-gif`, `chat:send-sticker`, `effect:send` |
| `post` | publier un objet qui dure et que son auteur suit (un document, un sondage, une proposition) ; répond son `id` | `doc:post`, `poll:post`, `proposal:post` |
| `start` | commencer ce qui dure (une manche, une édition) | `disk:start`, `doc:start-edit`, `proposal:start-edit` |
| `edit` | modifier ce que j'ai publié, en auteur | `chat:edit`, `doc:edit`, `proposal:edit` |
| `end` | terminer avant son terme | `poll:end`, `holdem:end` |
| `continue` | passer à la suite : la manche, la donne, le tirage suivant | `disk:continue`, `coinche:continue`, `wheel:continue` |
| `react` / `rate` / `answer` / `cast` | réagir à un message ; noter ; répondre à un sondage ; voter | `chat:react`, `proposal:rate`, `poll:answer`, `vote:cast` |
| `add` | mettre une image envoyée dans une collection du salon | `sticker:add`, `emoji:add` |
| `create` | commencer une création du joueur, faite ensuite pièce à pièce | `deck:create` |
| `duplicate` / `rename` / `swap` | copier ; renommer ; échanger deux éléments | `deck:duplicate`, `deck:rename`, `emoji:rename`, `deck:swap` |
| `remove` | retirer un élément d'une collection (jamais `delete`, comme les évènements `…-removed`) | `sticker:remove`, `emoji:remove`, `deck:remove`, `proposal:remove` |
| `set` | régler : remplacer une valeur ou un réglage (un champ absent du corps reste tel quel) ; `set-<champ>` nomme le champ de la vue réglé, sauf quand le domaine est lui-même la valeur | `photo:set`, `profile:set`, `account:set-rooms`, `wheel:set-items`, `gif:set-favorites`, `disk:set-rules`, `holdem:set-rules`, `coinche:set-target`, `tarot:set-tricks-visible`, `cards:set-bots`, `cards:set-deal-mode`, `cards:set-look`, `cards:set-player-count`, `deck:set-card`, `deck:set-back`, `deck:set-names` |
| `reset` | remettre à zéro | `score:reset` |
| `ask` | demander ce que le serveur accorde ou met au vote | `host:ask`, `kick:ask` |
| `give` | donner à un joueur | `host:give`, `credit:give` |
| `choose` | choisir dans un catalogue (appliqué, ou mis au vote) | `activity:choose` |
| `renew` | remplacer un secret | `account:renew` |
| `deal` / `play` / `pass` | distribuer ; jouer des cartes ; passer (un coup de jeu) | `cards:deal`, `cards:play`, `cards:pass` |
| `bid` / `call` / `discard` / `announce` / `act` | enchérir (passer compris) ; appeler un roi ; écarter ; annoncer ; agir au Hold'em | `tarot:bid`, `coinche:bid`, `tarot:call`, `tarot:discard`, `tarot:announce-handful`, `tarot:announce-chelem`, `holdem:act` |
| `guess` / `spin` | placer sa réponse ; lancer la roue | `disk:guess`, `wheel:spin` |

Les mots écartés et leur verbe : `delete` → `remove` ; `update`, `save` → `set` ; `find` → `check` ; `say` → `bid`
(la Coinche « parle » comme le Tarot enchérit) ; `next`, `edit` (pour la roue) → `continue` ; `play` (un effet) →
`send` (`play` reste aux cartes) ; `history`, `trending` → `list` ; `ticket` → `get-ticket` ; `edit-open` →
`start-edit`.

#### 2.4 Les évènements : un nom, sans `:`

- **Canaux Socket.IO** : un nom en kebab-case, ce qui arrive : `hello`, `fatal`, `event`, `state`, `room-gone`,
  `effect`, `proposal`. Majorité : six sur sept ; `fx` (abréviation) devient `effect`.
- **Type d'un évènement** (`RoomEvent.type`, `ProposalEvent.type`) : `<objet>` quand l'évènement porte la nouvelle
  valeur entière de cet objet (`member`, `host`, `reactions`, `stickers`, `emoji`, `activity`, `disk`, `wheel`,
  `cards`) ; `<objet>-<participe passé>` quand il dit ce qui est arrivé à un élément : `message-added`,
  `message-updated` (par le serveur : l'aperçu arrivé, le sondage qui avance), `message-edited` (par son auteur),
  `message-removed`. Sur un canal qui nomme déjà l'objet, le participe seul : `added`, `edited`, `removed`, `rated`
  (canal `proposal`). `message` (un message ajouté) devient `message-added`, seul écart.

#### 2.5 Les champs : camelCase, anglais, sans abréviation

- camelCase, en anglais, des mots entiers ; le nom d'un champ dit ce qu'il contient, avec **un seul sens et un seul
  type dans tout le protocole** (un champ du même nom dans deux vues dit la même chose).
- **Abréviations permises** (liste fermée) : `id`, `url`, `src` (une image montrée, comme en HTML), `w`, `h`, `x`,
  `y`, `min`, `max`. Toute autre est écrite en entier : `q` → `query`, `pts` → `points`, `secs` → `seconds`, `seq` →
  `sequence`, `pic` → `picture`, `thumb` → `thumbnail`. Les noms gelés de la décision 6 restent (`len`, le vocabulaire
  des jeux de cartes, Tiptap).
- **Pas de préfixe** de projet ou de maquette dans un champ (`scd`, `slp`) : un espace de noms se met dans une valeur
  (2.12).
- Une préposition ou un pronom n'est pas un nom : `of` → `playerCount`, `yours` → `extensionVersion`, `from` (l'angle
  de départ de la roue) → `startAngle` ; `from`, `to`, `by` restent des rôles de joueurs (2.7).

#### 2.6 Les booléens

- Un booléen est un **adjectif**, un **participe passé** ou un mot dont la valeur vraie se lit comme une affirmation :
  `closed`, `secret`, `animated`, `removed`, `pending`, `kept`, `insecure`, `exists`, `yes`, `more`. Majorité : une
  quarantaine. Jamais de préfixe `is`, `has`, `should` : `hasMore` (seul de sa sorte) devient `more`, comme la réponse
  de `proposal:list`.
- Un booléen n'est pas un nom ni un verbe d'état : `edge` → `bordered`, `mirror` → `mirrored`, `showTricks` →
  `tricksVisible`, `round` (la table joue) → `playing`.
- **Une option d'intention** dit ce qu'elle demande en plus, par un verbe : `send` (`sticker:add`), `resume`
  (`account:check`), `removeMedia` (`chat:edit`).
- Un participe qui désigne un joueur n'est pas un booléen ; il devient le rôle (2.7) : `held` → `holder`.

#### 2.7 Les identifiants, clés et adresses

- `id` seul est **l'identifiant de l'objet lui-même**, jamais d'un autre.
- L'identifiant d'un autre objet porte **son rôle**, sans suffixe : `from`, `by`, `to`, `author`, `owner`, `host`,
  `target`, `turn`, `winner`, `player`, `holder`, `scorer`, `deck`. Quand le rôle n'est que « une chose de ce genre »,
  `<genre>Id` : `mediaId`, `stickerId`, `videoId`. Majorité : une trentaine de rôles ; `hostId` → `host`,
  `user` → `player`, `account` (palmarès) → `player`, `media` (un identifiant) → `mediaId`, `youtube` → `videoId`.
- Une liste d'identifiants : `ids`, ou le pluriel du rôle (`voters`, `winners`), ou le participe qui les qualifie
  (2.8).
- Un salon se désigne par sa **clé** : `key` pour le salon lui-même, `room` comme rôle (`UnreadQuery.room`).
- Une adresse : `url`, `src`, ou le nom de la version d'une image qu'elle montre (`full`, `large`, `still`, `photo`,
  `image`) ; une autre adresse finit par `Url` : `download` → `downloadUrl`.

#### 2.8 Les listes, dictionnaires et nombres

- Une **liste** porte un nom **au pluriel** (`seats`, `items`, `mentions`, `pictures`) ; une liste de joueurs peut se
  nommer par le **participe** qui les qualifie (`answered`, `waiting`, `ready`, et au dictionnaire `paid`). Un
  dictionnaire porte le pluriel de ce qu'il contient (`guesses`, `answers`, `reactions`). `card` (une liste de blocs)
  → `cardBlocks`.
- **Un nombre n'est jamais un pluriel nu** (réservé aux listes : `mentions` est une liste dans un message, un nombre
  dans `UnreadAnswer`). Un nombre d'éléments : `count` quand l'objet compté est le sujet, `total` pour une liste
  paginée, sinon `<nom au singulier>Count` (`mentionCount`, `frameCount`, `imageCount`, `humanCount`, `playerCount`) ou
  `<nom>Left` (`triesLeft`). Une moyenne : `average` ou `<nom>Average` (`others` → `othersAverage`).
- Une grandeur porte son unité quand elle n'est pas évidente : `bytes`, `seconds`, `angle` (degrés), `hue` (0 à 359).

#### 2.9 Les instants et les durées

- **Un instant** : en millisecondes depuis l'époque, horloge du serveur ; `at` ou `<participe>At` (`createdAt`,
  `editedAt`, `joinedAt`, `updatedAt`, `startedAt`, `freedAt`). Le début d'un état qui dure : `<état>Since`
  (`awaySince`, `turnSince`). La fin qui arrive seule : `deadline` (un sondage, une manche, un vote). La fin d'une
  permission : `until` (l'édition acceptée jusqu'à). L'heure du serveur à l'envoi, pour caler l'horloge :
  `serverTime`, seule de son espèce. `freed` → `freedAt`, `ends` (un vote) → `deadline`.
- **Une durée** : `<nom>Ms` en millisecondes (`retryIn` → `retryMs`), `seconds` ou `<nom>Seconds` en secondes
  (`roundSeconds`, `secs` → `seconds`).
- **Une borne de ligne** (l'identifiant d'un message) : `before` / `after`, exclusives (`chat:list.before`,
  `room:join.after`) ; `since` est réservé aux instants : `ChatPage.since` et `UnreadQuery.since` deviennent `after`.
  Un décalage dans une liste : `offset` (`proposal:list.after`, qui compte des cartes, devient `offset`).

#### 2.10 Les valeurs : codes, catalogues, réponses

- Une valeur d'un ensemble fermé (un type, une phase, une raison, un mode, une réponse courte) est en **minuscules,
  anglais, kebab-case** : `message-removed`, `outside-games`, `no-key`, `already`, `waiting`. Toutes le sont déjà,
  hors des noms gelés (décision 6).
- **Un code d'erreur** dit pourquoi, par un mot (`outdated`, `retired`, `limited`, `no-key`, `down`). Une erreur dite
  à un joueur n'est pas un code : c'est son texte en français, dans `Ack.error`.

#### 2.11 Une réponse, un évènement diffusé

- **La réponse** à une intention est son accusé, `Ack<T>` (`{ ok: true, value }` ou `{ ok: false, error }`), à
  l'émetteur seul ; elle n'a pas de nom à elle (celui de l'intention) et son type est dans `<Domaine>Results`. Elle
  porte ce que seul l'émetteur doit savoir ou ce qu'il lui faut aussitôt : l'`id` de ce qu'il a publié (`post`), sa
  création privée (`deck:*` rend la `DeckView`), une page qu'il a demandée (`list`, `search`), un ticket. Sinon `null`.
- **Un évènement diffusé** dit au salon ce qui change, **à l'émetteur aussi** : la réponse ne le répète pas. Numéroté
  (`event`, avec `sequence` : un trou fait rejoindre) quand le perdre fausserait l'état ; non numéroté (`effect`,
  `proposal`) quand le perdre ne fausse rien. Fait **par joueur** quand chacun en voit une part différente (`state`,
  `proposal` de type `rated`) : jamais une information cachée (règle 4).

#### 2.12 Les messages de l'extension

- Sur un canal partagé avec d'autres (`window.postMessage`, `chrome.runtime.sendMessage`), un message est
  `{ type: 'slp-<domaine>-<nom>', … }` : `slp-panel-close`, `slp-panel-media`, `slp-panel-state`,
  `slp-youtube-ready`, `slp-youtube-state`, `slp-youtube-command`, `slp-youtube-volume`. Le préfixe `slp-` est le seul
  espace de noms du projet ; il va dans une valeur, jamais dans un nom de champ. Majorité : `PANEL_STATE` (`'slp-panel'`)
  et les noms de l'extension (`slp-media`, `slp-media-state`, les clés `slp-*`).
- Sur un canal à lui (un port nommé, la socket), pas de préfixe : `{ type: 'command' }`, `{ type: 'gain' }`.
- Un nom posé dans la page (évènement DOM, nom d'un cadre, clé de stockage, port) commence par `slp-` :
  `FRAME_NAME_PREFIX` passe de `slp:` à `slp-` (`slp-web`).

#### 2.13 Ce qui n'est pas renommé

Un renommage ne change ni le type, ni le sens, ni les valeurs : un champ facultatif le reste, sauf A4-81. La règle
« une valeur toujours envoyée n'est jamais facultative » (`update-protocol-v2`, décision 5) reste celle des formes.

### 3. La table des renommages

Inventaire complet de `src/protocol/**`, des deux instantanés, de `server-events.ts`, `panel-wire.ts`,
`media-wire.ts`, `media.ts`, `youtube-player.ts`, `unread.ts` et des types des moteurs envoyés tels quels hors jeux de
cartes (`Poll`, `Vote`, `Wheel.Spin`, `Proposals.Rating`). « Base » : le nom est aussi gardé en base (décision 5).

#### 3.1 Intentions (42 sur 87)

| Avant | Après | Règle |
|---|---|---|
| `account:find` | `account:check` | 2.3 (un verbe par sens, comme `room:check`) |
| `rooms:save` | `account:set-rooms` | 2.2 (singulier ; mes salons sont ceux du compte, `AccountView.rooms`), 2.3 (`save` → `set`) |
| `profile:update` | `profile:set` | 2.3 (`update` → `set`) |
| `game:reset` | `score:reset` | 2.2 (le domaine est le classement, `scores`, `ScoreKey`) |
| `palmares:get` | `palmares:list` | 2.3 (une liste) |
| `chat:history` | `chat:list` | 2.1, 2.3 (un nom → une page d'une liste) |
| `chat:media` | `chat:send-image` | 2.1, 2.3 (envoyer ; l'image, comme `MediaView.kind`) |
| `chat:gif` | `chat:send-gif` | 2.1, 2.3 |
| `sticker:send` | `chat:send-sticker` | 2.2 (le domaine est le chat, qui reçoit le message) |
| `media:ticket` | `media:get-ticket` | 2.1, 2.3 |
| `gif:trending` | `gif:list-trending` | 2.1, 2.3 |
| `gif:favorites` | `gif:set-favorites` | 2.1, 2.3 |
| `doc:edit-open` | `doc:start-edit` | 2.1 (le verbe en tête), 2.3 |
| `proposal:edit-open` | `proposal:start-edit` | idem |
| `proposal:delete` | `proposal:remove` | 2.3 (`delete` → `remove`, comme l'évènement `removed`) |
| `wheel:set` | `wheel:set-items` | 2.3 (`set-<champ>`) |
| `wheel:edit` | `wheel:continue` | 2.3 (`edit` = l'auteur modifie ; ici, le tirage suivant) |
| `disk:rules` | `disk:set-rules` | 2.1, 2.3 |
| `disk:next` | `disk:continue` | 2.3 |
| `cards:bots` | `cards:set-bots` | 2.1, 2.3 |
| `cards:deal-mode` | `cards:set-deal-mode` | 2.1, 2.3 |
| `cards:players` | `cards:set-player-count` | 2.1, 2.3, 2.8 |
| `cards:look` | `cards:set-look` | 2.1, 2.3 |
| `tarot:tricks` | `tarot:set-tricks-visible` | 2.1, 2.3, 2.6 |
| `tarot:handful` | `tarot:announce-handful` | 2.1, 2.3 |
| `tarot:chelem` | `tarot:announce-chelem` | 2.1, 2.3 |
| `holdem:rules` | `holdem:set-rules` | 2.1, 2.3 |
| `coinche:say` | `coinche:bid` | 2.3 (un sens, un verbe : enchérir, comme `tarot:bid`) |
| `coinche:next` | `coinche:continue` | 2.3 |
| `coinche:target` | `coinche:set-target` | 2.1, 2.3 |
| `effect:play` | `effect:send` | 2.3 (`play` reste aux cartes ; un effet s'envoie au salon) |
| `decks:list` | `deck:list` | 2.2 (singulier) |
| `decks:create` | `deck:create` | 2.2 |
| `decks:rename` | `deck:rename` | 2.2 |
| `decks:card` | `deck:set-card` | 2.1, 2.2, 2.3 |
| `decks:swap` | `deck:swap` | 2.2 |
| `decks:back` | `deck:set-back` | 2.1, 2.2, 2.3 |
| `decks:names` | `deck:set-names` | 2.1, 2.2, 2.3 |
| `decks:duplicate` | `deck:duplicate` | 2.2 |
| `decks:delete` | `deck:remove` | 2.2, 2.3 |
| `decks:ticket` | `deck:get-ticket` | 2.1, 2.2, 2.3 |
| `decks:room` | `deck:list-room` | 2.1, 2.2, 2.3 |

Inchangées (45) : `account:renew`, `activity:choose`, `cards:deal`, `cards:pass`, `cards:play`, `chat:edit`,
`chat:react`, `chat:send`, `credit:give`, `disk:guess`, `disk:join`, `disk:start`, `doc:edit`, `doc:post`,
`emoji:add`, `emoji:remove`, `emoji:rename`, `gif:search`, `holdem:act`, `holdem:end`, `host:ask`, `host:give`,
`kick:ask`, `photo:set`, `poll:answer`, `poll:end`, `poll:post`, `proposal:edit`, `proposal:export`,
`proposal:get`, `proposal:list`, `proposal:post`, `proposal:rate`, `room:check`, `room:join`, `room:leave`,
`sticker:add`, `sticker:remove`, `table:join`, `table:leave`, `tarot:bid`, `tarot:call`, `tarot:discard`,
`vote:cast`, `wheel:spin`.

#### 3.2 Évènements (2)

| Avant | Après | Règle |
|---|---|---|
| canal Socket.IO `fx` | `effect` | 2.4, 2.5 (abréviation) |
| `RoomEvent` de type `message` | `message-added` | 2.4 (comme `message-updated`, `-edited`, `-removed`) |

#### 3.3 Champs (45 renommés, 1 retiré)

| Où | Avant | Après | Règle | Base |
|---|---|---|---|---|
| `RoomState`, évènement `host` | `hostId` | `host` | 2.7 | |
| `RoomState`, `SequencedEvent` | `seq` | `sequence` | 2.5 | |
| `AccountView`, `profile:set` | `quick` | `quickReaction` | 2.5 (un adjectif seul ne dit pas ce qu'il contient) | colonne `quick`, gardée |
| `account:check` (réponse) | `retryIn` | `retryMs` | 2.9 | |
| `ServerVersions` (`hello`, refus) | `download` | `downloadUrl` | 2.7 | |
| `ConnectRefusal` | `yours` | `extensionVersion` | 2.5 | |
| `ActivityChoice` (Cartes) | `players` | `playerCount` | 2.8 | `rooms.rules` |
| `ChatPage` | `hasMore` | `more` | 2.6 | |
| `ChatPage` | `since` | `after` | 2.9 | |
| `MediaView` | `frames` | `frameCount` | 2.8 | |
| `LinkPreview` | `youtube` | `videoId` | 2.7 | `messages.data`, cache Redis |
| `gif:search` | `q` | `query` | 2.5 | |
| `ProposalCardView` | `card` | `cardBlocks` | 2.8 | |
| `ProposalCardView` | `thumb` | `thumbnail` | 2.5 | |
| `ProposalRating` (`Proposals.Rating`) | `others` | `othersAverage` | 2.8 | |
| `ProposalExportRow` | `images` | `imageCount` | 2.8 | |
| `proposal:list` | `after` | `offset` | 2.9 | |
| `PollOutcome` (`Poll.outcome`) | `hostEdge` | `authorEdge` | A4-102 ; 2.5 (un sens : c'est l'auteur qui départage) | `messages.data` |
| `PollContent` (`Poll.PollDraft`), `poll:post` | `pics` | `pictures` | 2.5 | `messages.data` |
| `Vote` (`VoteMessageData`) | `yes` | `yesVoters` | 2.5 (`vote:cast.yes` est un booléen), 2.7 | `messages.data` |
| `Vote` | `no` | `noVoters` | idem | `messages.data` |
| `Vote` | `ends` | `deadline` | 2.9 | `messages.data` |
| `EffectView`, `effect:send` | `pic` | `picture` | 2.5 | |
| `PalmaresEvent` | `id` | — (retiré) | 2.7 (`id` est l'objet lui-même ; c'était l'identifiant du joueur, déjà dans `account`) | |
| `PalmaresEvent` | `account` | `player` | 2.7 | `palmares.data` |
| `PalmaresEvent` | `pts` | `points` | 2.5 | `palmares.data` |
| `PalmaresEvent` | `of` | `playerCount` | 2.5, 2.8 | `palmares.data` |
| `PalmaresEvent` | `humans` | `humanCount` | 2.8 | `palmares.data` |
| `UnreadQuery` (`POST /api/unread`) | `since` | `after` | 2.9 | |
| `UnreadAnswer` | `mentions` | `mentionCount` | 2.8 | |
| `SpinView` (`Wheel.Spin`) | `from` | `startAngle` | 2.5 | |
| `CardSeatView`, `CardsTableView.late` | `user` | `player` | 2.7 | |
| `CardSeatView` | `credit` | `scorer` | 2.5 (`MemberView.credit` est un nombre) | |
| `CardSeatView` | `held` | `holder` | 2.6, 2.7 | |
| `CardSeatView` | `freed` | `freedAt` | 2.9 | |
| `CardsTableView`, `cards:set-player-count` | `players` | `playerCount` | 2.8 | |
| `CardsTableView` | `round` | `playing` | 2.5 (`round` est un numéro ailleurs), 2.6 | |
| `CardsTableView` | `showTricks` | `tricksVisible` | 2.6 | |
| `tarot:set-tricks-visible` | `show` | `visible` | 2.6 | |
| `CardsTableView.late` | `secs` | `seconds` | 2.5, 2.9 | |
| `DeckCard` | `media` | `mediaId` | 2.7 | |
| `DeckView`, `RoomDeckView`, `deck:create` (`back`), `deck:set-back` | `edge` | `bordered` | 2.6 | colonne `edge`, gardée |
| mêmes lieux | `mirror` | `mirrored` | 2.6 | colonne `mirror`, gardée |
| `deck:swap` | `a` | `first` | 2.5 | |
| `deck:swap` | `b` | `second` | 2.5 | |
| `cards:set-look` | `id` | `deck` | 2.7 | |

#### 3.4 Messages et valeurs de l'extension (5)

| Avant | Après | Règle |
|---|---|---|
| `{ scd: 'close' }` (l'app → son panneau) | `{ type: 'slp-panel-close' }` | 2.5, 2.12 |
| `{ scd: 'media', media }` | `{ type: 'slp-panel-media', media }` | 2.5, 2.12 |
| `PANEL_STATE` = `'slp-panel'` | `'slp-panel-state'` | 2.12 (`slp-<domaine>-<nom>`) |
| YouTube : `{ slp: 'yt', type: 'ready' \| 'state', … }`, `{ slp: 'yt', command }`, `{ slp: 'yt', volume }` ; `YOUTUBE_MARK` | `{ type: 'slp-youtube-ready' \| 'slp-youtube-state', … }`, `{ type: 'slp-youtube-command', command }`, `{ type: 'slp-youtube-volume', volume }` ; `YOUTUBE_MARK` retiré | 2.5, 2.12 |
| `FRAME_NAME_PREFIX` = `'slp:'` (`slp:web`) | `'slp-'` (`slp-web`) | 2.12 |

#### 3.5 Rendus obligatoires (A4-81, 2)

| Où | Avant | Après |
|---|---|---|
| `DocMessageData` | `mentions?: Mention[]` | `mentions: Mention[]` (vide permis) |
| `DocMessageData` | `participants?: string[]` | `participants: string[]` (l'auteur d'abord) |

### 4. A4-81 : `mentions` et `participants` d'un document

Une donnée toujours envoyée est obligatoire (`update-protocol-v2`, décision 5) ; `DocMessageData` gardait les deux
champs facultatifs parce que la donnée gardée en base (jsonb) les omet : `mentions` quand il n'y en a pas,
`participants` hors « @activity ». La remarque de l'utilisateur porte sur la définition : un document n'a pas toujours
de mention, mais il a toujours un auteur.

- **`mentions: Mention[]`**, toujours présent, **vide** quand le document ne mentionne personne. Une liste vide est
  la valeur « aucune » (2.8, et la règle des intentions : `mentions` y est déjà obligatoire, vide sans mention).
- **`participants: string[]`**, toujours présent : **les joueurs que le document concerne**, son **auteur d'abord**,
  puis, s'il contient un « @activity », les participants de l'activité figés à l'envoi (au plus 50, l'auteur jamais
  deux fois). Il n'est donc jamais vide tant que le compte de l'auteur existe ; un auteur dont le compte a été supprimé
  depuis (`from: null`) n'y figure plus, et la liste ne garde que les participants figés (vide sans « @activity »).
- **Où** : dans la vue (`messageView`, côté serveur), pour un message de type `doc` seulement. La donnée gardée en base
  ne change pas (les participants figés seuls, comme un message du chat) : pas de migration, et `checkMentions` reçoit
  toujours les participants sans l'auteur (sinon un « @activity » seul avec l'auteur serait gardé à tort).
- **Ce que l'auteur dans la liste ne change pas** : un message ne mentionne jamais son auteur (`mentionsMe`,
  `DocInline`, la requête des non-lus excluent déjà l'auteur) ; un « @activity » vise toujours les participants
  figés, l'auteur n'en fait pas partie pour être notifié.
- Rejeté : `participants: string[] | null` (nul hors « @activity », la proposition de la revue SHARED-11) et une liste
  vide hors « @activity » — cohérents aussi, mais la définition de l'utilisateur (« il y a forcément un auteur ») veut
  une liste qui nomme l'auteur. Rejeté aussi : écrire l'auteur dans la donnée gardée (une migration de chaque document,
  et l'identifiant d'un compte supprimé gardé).
- Le message texte du chat (`MessageView.data`, ouvert) et `ProposalMessageData` (sans « @activity ») ne changent pas.

### 5. A4-102 et la migration des noms gardés en base

`hostEdge` vient de l'activité Sondage supprimée (`remove-poll-activity`) : c'est l'auteur qui départage. Il est
gardé dans le `data` jsonb du message du sondage (`chatPoll.outcome`), pas dans une colonne. La règle : **un nom du
fil gardé tel quel en base est migré avec lui** (exigence « Noms gardés en base, renommés avec le fil ») — le lecteur
ne garde aucun ancien nom.

Une migration de données (`pnpm --filter @slopesque/server exec drizzle-kit generate --custom --name wire_names`,
`0017_wire_names.sql`), rejouable (deux fois : le même résultat) :

```sql
-- Sondages : le départage par l'auteur, les images des choix ; un sondage d'avant add-poll-app prend son auteur.
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,outcome,hostEdge}',
  '{chatPoll,outcome,authorEdge}', "data" #> '{chatPoll,outcome,hostEdge}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,outcome}') ? 'hostEdge';
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,poll,pics}',
  '{chatPoll,poll,pictures}', "data" #> '{chatPoll,poll,pics}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,poll}') ? 'pics';
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,host}', '{chatPoll,author}',
  COALESCE(NULLIF("data" #> '{chatPoll,author}', 'null'::jsonb), "data" #> '{chatPoll,host}'))
WHERE "kind" = 'poll' AND ("data" -> 'chatPoll') ? 'host';
-- Votes : les listes de votants et l'échéance.
UPDATE "messages" SET "data" = jsonb_set("data", '{vote}', (("data" -> 'vote') - 'yes' - 'no' - 'ends')
  || jsonb_build_object('yesVoters', COALESCE("data" #> '{vote,yes}', '[]'::jsonb),
    'noVoters', COALESCE("data" #> '{vote,no}', '[]'::jsonb), 'deadline', "data" #> '{vote,ends}'))
WHERE "kind" = 'vote' AND ("data" -> 'vote') ?| array['yes', 'no', 'ends'];
-- Le choix d'activité qu'un vote proposait : le nombre de joueurs des Cartes (comme `rooms.rules`).
UPDATE "messages" SET "data" = jsonb_set("data" #- '{vote,choice,players}', '{vote,choice,playerCount}',
  "data" #> '{vote,choice,players}')
WHERE "kind" = 'vote' AND ("data" #> '{vote,choice}') ? 'players';
-- Aperçus de liens : la vidéo YouTube.
UPDATE "messages" SET "data" = jsonb_set("data" #- '{preview,youtube}', '{preview,videoId}',
  "data" #> '{preview,youtube}')
WHERE ("data" -> 'preview') ? 'youtube';
-- Palmarès : le joueur, ses points, le nombre de joueurs et d'humains.
UPDATE "palmares" SET "data" = ("data" - 'account' - 'pts' - 'of' - 'humans') || jsonb_strip_nulls(
  jsonb_build_object('player', "data" -> 'account', 'points', "data" -> 'pts', 'playerCount', "data" -> 'of',
    'humanCount', "data" -> 'humans'))
WHERE "data" ?| array['account', 'pts', 'of', 'humans'];
-- Choix d'activité gardé : le nombre de joueurs des Cartes.
UPDATE "rooms" SET "rules" = jsonb_set("rules" #- '{activity,players}', '{activity,playerCount}',
  "rules" #> '{activity,players}')
WHERE "rules" #>> '{activity,activity}' = 'cards' AND ("rules" -> 'activity') ? 'players';
```

- **Les lignes existantes** : celles des 30 derniers jours (messages, rétention), tout le palmarès, chaque salon. Un
  sondage ouvert n'a pas encore de résultat (`outcome: null`) : seul `pics` change ; le serveur qui redémarre relit ses
  sondages ouverts après la migration (elle passe au démarrage, sous verrou). Un vote ouvert est en mémoire et perdu au
  redémarrage, comme avant ; son message est migré.
- **Les colonnes** : aucune n'est renommée. Le nom SQL n'est pas sur le fil (Drizzle fait le lien), et renommer une
  colonne demande à `drizzle-kit generate` une réponse interactive (« renommée ou recréée ? »). La propriété TypeScript
  de la table suit le nouveau nom (`quickReaction: text('quick')`, `bordered: boolean('edge')`,
  `mirrored: boolean('mirror')`) : `pnpm db:check` reste vide.
- **Le lecteur** : `poll-view.ts` ne lit plus `host` ; `palmares.service.ts` joint sur `data->>'player'`.
- **Les tests** (`apps/server/test/migrations.test.ts`, comme `0005`) : chaque `UPDATE` sur des lignes de chaque forme
  (avec et sans le champ, `null`, un autre type de message), rejoué deux fois.
- **Retour arrière** : une image d'avant cette migration lirait les anciens noms ; revenir en arrière après le
  déploiement demande les mêmes requêtes, noms échangés (écrites dans le test comme aller-retour :
  `apps/server/test/support/wire-names.ts`). Le `host` d'un sondage n'est pas rendu : son `author`, que l'ancien
  lecteur lit d'abord, suffit. Comme pour `0005`, et la base peut encore être remise à zéro avant la 0.2.0
  (l'utilisateur, A4-102).

```sql
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,outcome,authorEdge}',
  '{chatPoll,outcome,hostEdge}', "data" #> '{chatPoll,outcome,authorEdge}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,outcome}') ? 'authorEdge';
UPDATE "messages" SET "data" = jsonb_set("data" #- '{chatPoll,poll,pictures}',
  '{chatPoll,poll,pics}', "data" #> '{chatPoll,poll,pictures}')
WHERE "kind" = 'poll' AND ("data" #> '{chatPoll,poll}') ? 'pictures';
UPDATE "messages" SET "data" = jsonb_set("data", '{vote}', (("data" -> 'vote') - 'yesVoters' - 'noVoters' - 'deadline')
  || jsonb_build_object('yes', COALESCE("data" #> '{vote,yesVoters}', '[]'::jsonb),
    'no', COALESCE("data" #> '{vote,noVoters}', '[]'::jsonb), 'ends', "data" #> '{vote,deadline}'))
WHERE "kind" = 'vote' AND ("data" -> 'vote') ?| array['yesVoters', 'noVoters', 'deadline'];
UPDATE "messages" SET "data" = jsonb_set("data" #- '{vote,choice,playerCount}', '{vote,choice,players}',
  "data" #> '{vote,choice,playerCount}')
WHERE "kind" = 'vote' AND ("data" #> '{vote,choice}') ? 'playerCount';
UPDATE "messages" SET "data" = jsonb_set("data" #- '{preview,videoId}', '{preview,youtube}',
  "data" #> '{preview,videoId}')
WHERE ("data" -> 'preview') ? 'videoId';
UPDATE "palmares" SET "data" = ("data" - 'player' - 'points' - 'playerCount' - 'humanCount') || jsonb_strip_nulls(
  jsonb_build_object('account', "data" -> 'player', 'pts', "data" -> 'points', 'of', "data" -> 'playerCount',
    'humans', "data" -> 'humanCount'))
WHERE "data" ?| array['player', 'points', 'playerCount', 'humanCount'];
UPDATE "rooms" SET "rules" = jsonb_set("rules" #- '{activity,playerCount}', '{activity,players}',
  "rules" #> '{activity,playerCount}')
WHERE "rules" #>> '{activity,activity}' = 'cards' AND ("rules" -> 'activity') ? 'playerCount';
```
- **Redis** : le cache des aperçus de liens (une semaine) garde l'ancienne forme : sa clé change à la phase B, l'ancienne
  expire seule. Le cache des non-lus (10 s) et celui des GIF (forme inchangée) restent.

### 6. Les noms gelés

Restent tels quels, et le garde-fou (décision 9) les connaît par une liste nommée :

| Noms | Pourquoi |
|---|---|
| Clés de `chrome.storage` et de `localStorage` (`slp-device`, `slp-seen`, `slp-persist`, `slp-open`, `slp-frame-sites`, `slp-sound`, `slp-dev-keep-ms`), mémoire des applications (`appSlot`), IndexedDB (projets du Dessin), brouillon du Sondage (`pics` sur l'appareil) | gardés sur l'appareil : un renommage perdrait les réglages et brouillons ; ce ne sont pas des noms du fil. Le brouillon du Sondage passe de sa forme (`pics`) à celle du fil (`pictures`) à l'envoi |
| Commandes du manifeste (`toggle-panel`, `mute-sound`), permissions | les raccourcis choisis par l'utilisateur leur sont liés |
| États et coups des jeux de cartes (`Tdc`, `Tarot`, `Holdem`, `Coinche` et leurs vues ; `r`, `s`, `sb`, `bb`, `chien`, `ecart`, `holes`, `mult`, `Speech`… ; les corps de `holdem:act`, `coinche:bid`, `tarot:bid`, les réglages `holdemRules`) | le vocabulaire de chaque jeu, défini par ses règles et ses moteurs ; envoyés tels quels par place. Les noms d'intentions des jeux, eux, suivent la convention |
| Le document riche (`RichDoc` : `paragraph`, `bulletList`, `hardBreak`, `attrs`, `colspan`, `valign`, `v`, tailles `s`/`m`/`l`) | les noms de Tiptap (ProseMirror) et du HTML ; gardé en base et sur l'appareil |
| Clés de catalogue gardées partout : activités (`chat`, `disk`, `wheel`, `cards`), jeux (`tdc`, `tarot`, `holdem`, `coinche`), modes (`ray`, `amphi`), sortes de paquets, types de message, `chatPoll` | gardées en base (règles, classements par jeu, palmarès, messages) ; `tdc` et `amphi` sont les seules abréviations, connues des joueurs |
| Plages de texte (`Mention`, `MentionClaim`, `TextRange` : `at`, `len`) | gardées en base dans des listes de chaque message et proposition (migrer chaque élément de chaque liste pour un nom), lues par la requête des non-lus ; `at` y est la position dans le texte, seule autre acception de `at` |
| Colonnes SQL | décision 5 |

### 7. `PROTOCOL_VERSION` reste 2

Les renommages sont des changements qu'une extension d'avant ne suivrait pas, mais aucune extension publiée ne parle
le protocole 2 : la 0.1.0 est déjà refusée (protocole 1), et la 0.2.0 publiera ces noms (`update-protocol-v2`,
décision 8). Seules les constructions de développement d'avant la phase B parlent l'ancien protocole 2 ; elles ne
sont pas publiées. Leur **chat gardé** sur l'appareil a l'ancienne forme (`hasMore`, `hostEdge`…) : la clé du chat
gardé prend une marque de forme (`slp-chat:v2-names:` au lieu de `slp-chat:v2:`), et `dropOthers` efface l'ancienne.

### 8. Les specs mises à jour

Les specs (`specs/**/spec.md` des changements non archivés ; `openspec/specs/` est vide) qui nomment un nom renommé :

| Spec | Exigence | Mise à jour |
|---|---|---|
| `code-architecture` (`update-protocol-v2`) | Protocole sur le fil figé | scénario « Une enchère de Coinche sans valeur » : `coinche:bid` (MODIFIED ici) |
| `code-architecture` (`refactor-architecture`) | Catalogue unique des activités et des jeux | `cards:set-player-count` (MODIFIED ici) |
| `chat-notifications` (`add-unread-badge`) | Compte de la bulle par le serveur | `{ code, room, after }`, `mentionCount` (MODIFIED ici) |
| `richtext-app` | Données d'un document envoyé | A4-81 (ADDED ici) |
| `code-architecture` | Noms sur le fil ; Noms gardés en base, renommés avec le fil | la convention, A4-102 (ADDED ici) |
| `browser-app` (`add-sound-player`) | Son des sites du Navigateur | le cadre nommé `slp-web` (MODIFIED ici) |

Vérifié par recherche de chaque ancien nom dans `openspec/changes/*/specs/**` : aucune autre exigence ne nomme un nom
renommé (le cadre `slp:web` du Navigateur, trouvé à la phase B, est ajouté ci-dessus). `admin-console`
(`add-decks-app`) nomme `decks:delete` : une commande de la console, pas une intention
(hors du fil, inchangée). Les `design.md`, `proposal.md` et `tasks.md` des autres changements citent d'anciens noms
(`add-decks-app`, `add-mentions`, `add-richtext-app`, `add-proposals-app`, `update-protocol-v2`, `keep-panel-alive`,
`fix-chat-youtube`…) : ce sont les décisions de leur temps, laissées telles quelles ; la table 3 donne le nom actuel
de chacun. `ARCHITECTURE.md` cite des intentions (`doc:edit-open`, `cards:players`, `coinche:say`, `fx`, `scd`) : mis à
jour par la phase B, dans le même commit que le code.

### 9. Le garde-fou

Un test de `packages/shared` (`src/protocol-names.test.ts`, phase B) vérifie, à partir du registre (le JSON Schema
de chaque intention) et des déclarations de `src/protocol/**` et `server-events.ts` lues par le vérificateur de types
de TypeScript (interfaces et alias, suivis jusqu'à leurs propriétés) :

- chaque intention : `^<domaine>:<verbe>(-<mot>)*$`, le domaine et le verbe dans leurs listes (exportées par le test,
  écrites une fois ici et là) ;
- chaque nom de propriété des schémas d'intention et des vues : camelCase, pas de préfixe `is`/`has`, aucune
  abréviation hors de la liste permise et des noms gelés nommés, un nombre au pluriel seulement pour une unité
  (`bytes`, `seconds`…) ;
- chaque canal de `ServerEvents` et chaque `type` de `RoomEvent` et `ProposalEvent` : kebab-case, sans `:` ;
- les messages de l'extension (`slp-<domaine>-<nom>`) et le préfixe des cadres nommés (`slp-`).

Pendant la phase B, une liste des noms en attente (vidée commit par commit) gardait le test vert ; elle est retirée à
la fin, et un dernier test vérifie que les règles refusent bien les anciens noms (`pics`, `isOpen`, `of`…).

Un nom hors de la convention fait échouer `pnpm check` avec le nom et la règle.

## Risks / Trade-offs

- **Un nom oublié dans une chaîne non typée** (`@SubscribeMessage`, un test, un script de l'extension, l'e2e) : le
  serveur ne reçoit rien (« Le serveur ne répond pas. ») → la phase B cherche chaque ancien nom de la table dans tout le
  dépôt avant de conclure, et les huit suites e2e passent avec le même compte de vérifications.
- **Les données gardées** : la migration (décision 5) et son test ; un retour arrière d'image demande la migration
  inverse. La base peut être remise à zéro avant la 0.2.0.
- **L'extension** : `panel-core.js`, `kept-icon.js`, `media-bridge.js`, `unread.js` lisent des noms du fil en
  JavaScript, sans le compilateur → tests de l'extension et suites e2e (son du panneau, bulle de l'icône).
- **La page du lecteur YouTube** est servie par le serveur et lue par l'extension : les deux changent ensemble ; un
  serveur et une extension de développement de part et d'autre de la phase B ne se comprennent plus (lecteur muet), ce
  qu'aucun utilisateur ne verra (publiés ensemble).
- **Le volume** : 42 intentions, une centaine de fichiers. Le compilateur, les deux instantanés et le garde-fou rendent
  chaque oubli visible ; le lot est mécanique, sans changement de forme hors A4-81.
- **A4-81, l'auteur supprimé** : la liste peut être vide pour un document dont l'auteur a supprimé son compte. C'est
  la seule exception à « au moins l'auteur », dite dans la spec.

## Annexe : l'inventaire de ce qui ne change pas

Vérifié champ par champ contre la convention ; conforme, inchangé :

- **Poignée de main** : `code`, `protocol`, `version` ; `Hello` : `account`, `serverTime`, `insecure`, `server` ;
  `ServerVersions` : `version`, `protocol`, `minExtension` ; `ConnectRefusal.reason` ; `FatalReason` (`protocol`,
  `outdated`, `code`, `retired`, `limited`, `replaced`, et `server`) ; canaux `hello`, `fatal`, `event`, `state`,
  `room-gone` (`key`), `proposal`.
- **Salon** : `AccountView` (`id`, `name`, `gifFavorites`, `hue`, `rooms`) ; `SavedRoom` (`key`, `name`, `pending`) ;
  `MemberView` (`id`, `name`, `hue`, `photo`, `presence`, `awaySince`, `playing`, `scores`, `credit`, `joinedAt`) ;
  `Presence` (`here`, `away`, `gone`) ; `RoomState` (`room` : `key`, `name`, `createdAt` ; `me`, `members`, `chat`,
  `stickers`, `emoji`, `activity`, `scope`, `notice` : `id`, `title`, `text` ; `disk`, `wheel`, `cards`, `serverTime`) ;
  `RoomEvent` (`message-removed`, `reactions`, `member`, `host`, `message-updated`, `message-edited` : `quote`,
  `stickers`, `emoji`, `activity`, `disk`, `wheel`, `cards`) ; corps : `room:join` (`key`, `after`), `account:check`
  (`code`, `resume`), `host:give` (`to`), `vote:cast` (`id`, `yes`), `activity:choose` (`choice`), `credit:give`
  (`to`, `delta`), `kick:ask` (`name`), `profile:set` (`name`, `hue`) ; `ActivityChoice` (`activity`, `mode`,
  `cardGame`) ; réponses : `ok`/`unknown`, `exists`, `retired`, `name`, `triesLeft`, `already`/`taken`,
  `applied`/`vote`.
- **Chat** : `Quote` (`id`, `from`, `text`, `kind`, `gone`, `expired`, `removed`, `mentions`) ; `MessageView` (`id`,
  `from`, `kind`, `text`, `at`, `reply`, `reactions`, `media`, `preview`, `data`, `scope`, `editedAt`) ; `MessageKind`
  (`text`, `system`, `media`, `vote`, `credit`, `poll`, `removed`, `doc`, `proposal`) ; `CreditMessageData` (`by`,
  `to`, `delta`, `tier`, `words`) ; `PollMessageData.chatPoll` ; `MediaView` (`kind`, `src`, `full`, `animated`, `w`,
  `h`, `gif`, `removed`) ; `GifRef` (`id`, `provider`, `url`, `w`, `h`, `title`, `original`) ; `LinkPreview` (`kind`,
  `url`, `site`, `title`, `text`, `image`) ; `LibraryItem` (`id`, `w`, `h`, `bytes`, `animated`, `by`, `at`,
  `updatedBy`, `updatedAt`) ; `StickerView.src` ; `EmojiView` (`name`, `url`) ; `ChatPage` (`messages`, `start` :
  `begin`/`purged`) ; `GifPage` (`items`, `next`, `provider`, `error` : `no-key`/`refused`/`down`) ; corps :
  `chat:send` (`text`, `replyTo`, `mentions`), `chat:edit` (`id`, `text`, `mentions`, `removeMedia`), `chat:react`
  (`id`, `emoji`), `media:get-ticket` (`usage` : `chat`, `sticker`, `emoji`, `photo`, `poll`, `proposal`),
  `chat:send-image` (`mediaId`, …), `chat:send-gif` (`gif`, …), `sticker:add` (`mediaId`, `send`),
  `chat:send-sticker` (`id`, …), `sticker:remove`, `emoji:add` (`name`, `mediaId`), `emoji:rename`, `emoji:remove`,
  `photo:set` (`mediaId`), `gif:search` (`page`, `provider`), `gif:list-trending`, `gif:set-favorites`
  (`favorites`) ; réponse du ticket (`ticket`, `url`) ; `UploadResult` (`id`, `url`, `w`, `h`).
- **Documents** : `DocPicture` (`src`, `full`, `w`, `h`, `animated`) ; `DocMessageData` (`doc`, `pictures`) ;
  `doc:post` (`doc`), `doc:start-edit`, `doc:edit` (`id`, `doc`) ; réponses `{ id }`, `{ until }`.
- **Propositions** : `ProposalThumbnail` (`src`, `animated`) ; `ProposalCardView` (`id`, `author`, `at`, `editedAt`,
  `title`, `pictures`, `mentions`, `rating`) ; `ProposalView.doc` ; `ProposalRating` (`count`, `mine`,
  `othersCount`) ; `ProposalExportRow` (`id`, `title`, `author`, `at`, `editedAt`, `text`, `links`, `count`, `average`,
  `mine`) ; `ProposalMessageData` (`proposal` : `id`, `title` ; `mentions`) ; `ProposalEvent` (`added`, `edited`,
  `removed`, `rated` ; `card`, `id`, `rating`) ; `proposal:list` (`sort` : `date`/`crowns`) ; `proposal:rate` (`id`,
  `value`) ; réponse de la liste (`items`, `more`, `total`) ; `{ rows }`.
- **Sondage** : `PollOutcome` (`ranked` : `key`, `label`, `ids`, `value` ; `winner`, `tie`) ; `ChatPollView` (`poll`,
  `author`, `secret`, `seconds`, `deadline`, `min`, `count`, `answered`, `mine`, `closed`, `validated`, `answers`,
  `outcome`) ; `PollContent` (`kind`, `question`, `choices`) ; images d'un choix (`mediaId`, `stickerId`, `gif` ;
  vue : `kind`, `src`, `w`, `h`) ; `poll:post` (`seconds`, `secret`, `min`), `poll:answer` (`id`, `answer`).
- **Vote** (`Vote`) : `kind`, `by`, `target`, `choice`, `label`, `voters`, `result`.
- **Demi-disque** : `DiskView` (`rules` : `topic`, `left`, `right`, `roundSeconds`, `mode` ; `pending`, `round`,
  `phase` : `lobby`/`writing`/`guessing`/`reveal` ; `word`, `mode`, `target`, `host`, `guesses`, `results` :
  `distance`, `points`, `perfect` ; `hostPoints`, `deadline`) ; `disk:start` (`word`, `target`), `disk:guess`
  (`value`) ; réponse `now`/`pending`.
- **Roulette** : `WheelItemView` (`label`, `weight`) ; `SpinView` (`items`, `shares`, `angle`, `winner`, `at`) ;
  `WheelView` (`phase` : `writing`/`spinning`/`result` ; `items`, `spin`, `needle`, `round`).
- **Effets** : `EffectView` (`id`, `kind`, `by`, `target`, `hue`) ; `picture` (`kind` : `image`/`emoji`, `src`) ;
  `effect:send` (`kind`, `target`, `picture` : `kind`, `value`) ; sortes (`firework`, `confetti`, `hit`, `tomato`,
  `hammer`, `screamer`).
- **Palmarès** : `PalmaresEvent` (`at`, `game`, `name`, `hue`, `won`, `perfect`, `role`, `taker`, `partner`,
  `place`).
- **Table de cartes** : `CardSeatView` (`id`, `bot`) ; `CardsTableView` (`game`, `settings`, `seats`, `waiting`,
  `paid`, `turnSince`, `late` : `seat` ; `next` : `at`, `ready` ; `look` : `trumps`, `back`, `bots`) ; réglages
  (`bots`, `dealMode`, `holdemRules`, `coincheTarget`, `look`) ; `cards:play` (`cards`), `cards:set-bots` (`level`),
  `cards:set-deal-mode` (`mode`), `cards:set-player-count` (`game`), `cards:set-look` (`kind`), `tarot:call`
  (`card`), `tarot:discard` (`cards`), `tarot:announce-handful` (`level`), `coinche:set-target` (`target`) ;
  `table:join` : `ok`/`full`/`waiting` ; `DealMode` (`random`, `classic`).
- **Paquets** : `CardPicture` (`src`, `still`) ; `DeckCard` (`large`, `animated`, `bytes`) ; `DeckView` (`id`,
  `kind` : `trumps`/`back`/`bots`, `name`, `cards`, `names`, `createdAt`, `updatedAt`) ; `RoomDeckView` (`owner`) ;
  `LookChoice` ; corps : `deck:create` (`kind`, `name`, `back` : `mediaId` ; `names`), `deck:rename`, `deck:set-card`
  (`id`, `card`, `mediaId`), `deck:set-names`, `deck:get-ticket` (`shape` : `trump`/`back`, `crop` : `x`, `y`, `w`,
  `h`).
- **Non-lus** : `UnreadQuery` (`code`, `room`) ; `UnreadAnswer` (`count`, `inGame`).
- **Son et panneau** : `PanelMediaMessage.media` (`playing`, `held`, `none` : un état du lecteur, pas un rôle) ;
  `PanelStateMessage` (`panel`, `kept`) ; `PANEL_PARAM` (`panel`) ; `MediaFrameMessage` (`link` : `name`, `depth`,
  `origin` ; `title`, `site`, `media` : `state`, `audible`) ; `MediaCommand` (`command`, `gain`) ; ports et évènements
  `slp-media`, `slp-media-state`, `slp-media-command` ; YouTube : `title`, `state`, `muted`, `volume`, `command` ;
  `YOUTUBE_VOLUME_PARAM` (`volume`).
