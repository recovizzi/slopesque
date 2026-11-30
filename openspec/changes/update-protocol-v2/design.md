## Context

Le serveur et l'extension partagent `packages/shared` : construits ensemble, ils parlent toujours le même protocole.
Le seul client d'une autre construction est l'extension déjà publiée, 0.1.0. Jusqu'au 2026-11-29, chaque changement
devait la laisser jouer (`refactor-architecture` : « l'extension 0.1.0 publiée reste compatible ») ; les changements
suivants ont donc ajouté sans rien retirer. L'utilisateur lève cette exigence : une version majeure du protocole, et
l'extension publiée doit être mise à jour.

Ce qui détecte aujourd'hui un client d'une autre version (`apps/server/src/realtime/connection.gateway.ts`) : à la
connexion, le panneau envoie dans `auth` son code, `protocol: PROTOCOL_VERSION` et sa version (`EXT_VERSION`). Le
serveur refuse, dans cet ordre, une extension sans version ou plus ancienne que sa version minimale (`outdated`), puis
un protocole différent du sien (`protocol`) ; les deux refus portent ses versions et le lien de téléchargement, et le
panneau — 0.1.0 compris — montre pour l'un comme pour l'autre la page bloquante « Mets l'extension à jour ». La version
minimale vient de `MIN_EXTENSION_VERSION` (`.env`), sinon de `apps/server/package.json` (`slopesque.minExtension`,
écrite par `pnpm release --min-extension`), sinon « 0.1.0 ». La chaîne vérifiée le 2026-11-30 : la valeur écrite par
`pnpm release` est commitée avec la version et étiquetée ; le workflow Release construit l'image depuis le tag, et
`pnpm deploy --legacy` (Dockerfile) garde le champ dans `/app/package.json`, lu au démarrage ; `pnpm deploy:prod`
construit depuis l'arbre de travail, qui l'a aussi ; `MIN_EXTENSION_VERSION` de `infra/.env` (machine) la remplace.

## Goals / Non-Goals

**Goals:**
- Un protocole sans reste pour 0.1.0 : champs que chaque message porte obligatoires, valeurs et types morts retirés.
- Une version du protocole qui dit le changement : 0.1.0 refusée proprement, une construction de développement et le
  serveur de développement toujours d'accord.
- Les données gardées (base, Redis, appareil) lues sans surprise sous la nouvelle forme.

**Non-Goals:**
- Publier, étiqueter ou déployer : la release est celle de l'utilisateur (`pnpm release 0.2.0 --min-extension`).
- ~~Revoir les conventions d'origine du protocole qui ne doivent rien à 0.1.0 (`replyTo` et `text` facultatifs dans
  les intentions, `ChatPage.since`, `RoomState.notice`, les champs facultatifs d'un aperçu de lien).~~ Revu le
  2026-11-30 à la demande de l'utilisateur (décision 5).
- L'alias par salon (CHAT-001) : possible désormais, mais non demandé.

## Decisions

### 1. Un changement dédié plutôt qu'un amendement de `refactor-architecture`

La décision est datée, postérieure à la refonte, et touche des changements faits depuis (`add-mentions`,
`add-message-edit`, `add-unread-badge`, `update-host-command`) : un changement à part la porte avec ses tâches et sa
vérification, et modifie l'exigence « Protocole sur le fil figé » de `code-architecture`. `refactor-architecture` garde
son histoire (la refonte, elle, n'a rien changé au fil), avec une note qui renvoie ici. Rejeté : réécrire l'exigence
dans `refactor-architecture`, qui ferait dire à la refonte une règle qu'elle n'a pas suivie.

Les raisonnements des changements non archivés qui s'appuyaient sur la compatibilité (« additif », « rien ne change
pour 0.1.0 ») sont corrigés en place, avec la date ; l'exigence « Mentions et extension publiée » d'`add-mentions`
est retirée (elle n'avait d'objet que la compatibilité).

### 2. `PROTOCOL_VERSION` à 2, la version minimale à la release

Les formes changent (des champs deviennent obligatoires, une valeur disparaît) : c'est exactement ce que
`PROTOCOL_VERSION` signale, et le contrôle existe déjà. À 2, l'extension 0.1.0 est refusée dès la connexion (raison
`protocol`) et voit la page « Mets l'extension à jour » ; rien d'autre ne passe — `POST /api/unread` est plus récent
qu'elle. Une construction de développement (`pnpm build`) et le serveur de développement lisent la même constante :
ils restent d'accord.

`--min-extension` reste nécessaire à la release : sans lui, la version minimale reste « 0.1.0 » ; avec lui, elle est la
version publiée et l'extension 0.1.0 est refusée comme `outdated`, sa page nommant cette version. Depuis le
2026-11-30, `pnpm release` l'exige quand le protocole a changé (décision 6) et la page n'est jamais fausse avant la
release (décision 6). Rejeté : se passer de la
version du protocole et compter seulement sur `--min-extension` — une construction de développement n'a pas de
numéro de version significatif, et la version du protocole est ce qui dit qu'un client ne peut pas suivre, quelle que
soit la numérotation. Rejeté aussi : écrire dès maintenant `slopesque.minExtension` dans `package.json`, la version de
la prochaine release n'étant pas connue (c'est `pnpm release` qui l'écrit).

### 3. L'inventaire : retirer, rendre strict, ou garder avec sa raison

| Élément | Décision | Raison |
|---|---|---|
| `host:ask` → `'vote'` | retiré | plus jamais renvoyé (`update-host-command`) |
| `VoteKind` `'host'` (moteurs) | retiré | aucun vote d'hôte n'est plus lancé ; les anciens messages restent lisibles (décision 4) |
| `mentions` facultatif dans 5 intentions | obligatoire (`[]` sans mention) | facultatif « pour ne rien casser » (`add-mentions`) ; le client le connaît toujours |
| `MessageView.editedAt?` | `number \| null` | « absent » ne servait qu'à ne rien ajouter pour 0.1.0 |
| `MessageView.media?`, `preview?`, `data?`, `scope?` | `… \| null`, toujours posés | le serveur les posait déjà tous ; une seule façon de dire « rien » |
| `Quote.expired?`, `Quote.removed?` | `boolean` | même raison |
| `MediaView.removed?`, `MediaView.gif?` | `boolean`, `GifRef \| null` | même raison |
| `mentionsOf(quote)` dans le client | lu tel quel (`Quote.mentions`) | la relecture prudente servait au chat gardé d'une autre forme (décision 4) |
| `handshake.version` facultatif | gardé | un client sans version (d'avant les versions) reçoit la page de mise à jour plutôt que « Code invalide » |
| défaut `minExtension: '0.1.0'` (serveur) | gardé | le plancher sans release : la première version publiée ; `--min-extension` le relève |
| `mentionsOf`, `participantsOf` (lecture de `data`) | gardés | `data` est un enregistrement ouvert (jsonb), lu sans confiance sur le serveur et dans le client ; rien à voir avec 0.1.0 |
| `notifyMode` (valeur inconnue → défaut) | gardé | un réglage gardé sur l'appareil peut venir d'une autre version, plus ancienne ou plus récente |

### 4. Les données gardées

- **Base** (`messages`) : aucune migration. Une vue de message et sa citation sont construites à la lecture, depuis
  les colonnes : elles prennent la nouvelle forme pour les anciens messages aussi. Un ancien message sans
  `data.mentions` n'a simplement pas de mention (`mentionsOf` lit `data` sans confiance, comme toujours). Les anciens
  votes d'hôte (`data.vote.kind = 'host'`) sont tous clos — un vote ouvert est annulé au démarrage du serveur — et leur
  `kind` n'est plus lu une fois le vote clos : la carte se lit par son libellé et son résultat. Ils disparaissent avec
  la purge des 30 jours. Rejeté : réécrire leur `kind` en base, ce qui ferait mentir l'historique pour un champ que
  personne ne lit.
- **Redis** : on n'y garde que des limites, des aperçus de lien (`LinkPreview`), des pages de GIF et le compte de la
  bulle (`UnreadAnswer`), dont aucune forme ne change.
- **Appareil** : le chat gardé (`lib/chat-cache.ts`, 300 messages par salon) était écrit par l'extension installée,
  0.1.0 comprise : ses messages ont l'ancienne forme (citations sans `mentions`, sans `removed`…) et seraient relus
  tels quels, la reprise (`after`) ne rafraîchissant que les derniers. Sa clé porte désormais la version du protocole
  (`slp-chat:v2:…`) ; à la lecture, les chats d'une autre version sont effacés (comme les brouillons de plus d'un jour).
  Une mise à jour recharge donc une page du serveur. Rejeté : relire chaque message gardé avec un schéma, une
  relecture prudente de plus pour un cas qui ne se présente qu'une fois par appareil.

### 5. Une valeur toujours envoyée n'est jamais facultative (2026-11-30)

L'utilisateur : « si c'est logique et long terme et que la valeur est toujours envoyée, de ne pas la rendre optionnelle
dans les jeux de données car ce serait créer un artefact — corrige-le dès maintenant ». La règle, pour tout le
protocole (`packages/shared/src/protocol/**`) et les vues des moteurs : **un champ n'est facultatif que si son absence
dit ce qu'aucune valeur ne dit** — un changement partiel (absent : inchangé), une seule façon parmi plusieurs, la
version d'un client d'avant les versions, une donnée ouverte (jsonb) lue sans confiance. Sinon il est toujours envoyé,
et « rien » s'écrit `null`, `''`, `false` ou `[]` : une seule façon de le dire. Une forme dont un champ n'existe que pour
une variante est une union discriminée, pas un champ facultatif. Le panneau type désormais le corps de chaque intention
(`request(name, body)`, `IntentArgs`) : un producteur qui oublie un champ ne compile plus. Toujours `PROTOCOL_VERSION`
2 (rien n'est publié depuis).

| Élément | Décision | Raison |
|---|---|---|
| `replyTo` (`chat:send`, `chat:media`, `chat:gif`, `sticker:send`) | obligatoire, `null` sans réponse | toujours envoyé ; était `nullable` **et** facultatif |
| `text` (`chat:media`, `chat:gif`, `sticker:send`) | obligatoire, `''` sans texte | toujours envoyé |
| `gif:search`, `gif:trending` → `provider` | obligatoire, `null` | toujours envoyé ; deux façons de dire « aucun » |
| `chat:edit` → `removeMedia` | `boolean` obligatoire | un drapeau : `false` plutôt qu'absent |
| `account:find` → `resume` | `boolean` obligatoire | toujours envoyé (HTTP et WebSocket) |
| `room:join` → `after` | obligatoire, `null` sans chat gardé | « rien de gardé » est une valeur |
| `kick:ask` → `name` | obligatoire, `null` : le joueur en retard | idem |
| `effect:play` → `target`, `pic` | obligatoires, `null` | `target` était `nullable` et facultatif ; `pic` : celle du screamer |
| `coinche:say` → `value`, `suit` | union discriminée (`Coinche.Say` tel quel) | n'existent que pour une enchère ; le serveur ne comble plus un oubli par 0 / ♠ |
| `holdem:act` → `to` | union discriminée ; `Holdem.Move` (moteurs) aussi | n'existe que pour une relance |
| `poll:publish` → `pics[]` (`mediaId`, `stickerId`, `gif`) | union : une seule des trois | une image se trouve d'une seule façon |
| `ChatPage.since` | `number \| null` | posé par le serveur à chaque page ; le chat fusionné du panneau : `null` |
| `RoomState.notice` | `… \| null` | toujours posé par le serveur |
| `LinkPreview.text`, `image`, `embed` | `string \| null` | un aperçu gardé (base, Redis) d'avant est relu champ par champ (`previewView`) |
| `account:find` → `triesLeft`, `retryIn` | `number \| null` | « pas compté », « pas d'attente » sont des valeurs |
| Réglages de la table (`bots`, `dealMode`, `holdemRules`, `coincheTarget`) | toujours là | le serveur pose les défauts une fois (`CardGame.defaultSettings`) ; le panneau ne les répète plus |
| `profile:update`, `disk:rules`, `poll:settings`, `holdem:rules` | gardés | changements partiels : absent = inchangé (`hue`/`quick` : `null` efface) |
| `DiskView.pending` (`Partial`) | gardé | les règles en attente, partielles par nature |
| `handshake.version` | gardé | décision 3 |
| `ActivityChoice` → `mode`, `cardGame`, `tarotPlayers` | union par activité (décision 9, 2026-11-30) | le format d'une seule activité ; d'abord gardés (règles et votes en jsonb), puis tranché par l'utilisateur |
| `PalmaresEvent` → `pts`, `perfect`, `role`, `taker`, `partner`, `place`, `of`, `humans` | gardés | les champs de chaque jeu, enregistrés tels quels (jsonb) et relus pour les anciennes lignes |
| `MentionData.participants` | gardé | seulement avec « @activity », dans `data` (jsonb) |
| `MentioningMessage.data`, `reply` | gardés | pas un message du fil : ce que `mentionsMe` lit d'une vue ou d'une ligne du serveur |
| Moteurs : `Vote.target`, `choice`, `result` | gardés | `data.vote` (jsonb) : la cible d'un /kick, le choix d'un vote d'activité, le résultat une fois clos |
| Moteurs : `TCard.s` | gardé | un atout et l'Excuse n'ont pas de couleur (la variante est `kind`) |

### 6. La version minimale : configuration, gravée à la release, jamais fausse (2026-11-30)

- **Configuration** : `MIN_EXTENSION_VERSION` (schéma de l'environnement, `.env.example`) remplace la valeur gravée ;
  vide = pas de forçage (elle était refusée par le schéma).
- **Gravée à la release** : `slopesque.minExtension`, comme avant (contexte).
- **Garde-fou** (`tools/release-guard.mjs`, testé par `pnpm test:tools`, lancé par `pnpm check`) : si
  `PROTOCOL_VERSION` diffère de celle du dernier tag, `pnpm release` refuse sans portée « tout » (l'extension seule
  parlerait un protocole que le serveur déployé refuse ; le serveur seul refuserait toutes les extensions sans plus
  récente à télécharger), sans `--min-extension`, ou à une version compatible (avant 1.0 : la mineure suivante, 0.1.x →
  0.2.0 ; ensuite la majeure). `--dry-run` fait la même vérification.
- **Le refus de protocole** ne nomme jamais une version que l'extension refusée a déjà (`protocolMinimum`,
  `handshake.ts`) : la version minimale configurée si elle la dépasse (jamais le cas à ce contrôle, `outdated` passant
  avant), sinon la première version incompatible après la sienne (0.1.0 → 0.2.0). Le garde-fou garantit qu'un
  protocole change à une telle version : aucune extension plus ancienne ne le parle. Avant la release, l'extension
  0.1.0 lit donc « il demande la 0.2.0 ou plus récente » ; après `pnpm release 0.2.0 --min-extension`, la même phrase,
  par le refus `outdated`.
- Rejetés : nommer **la version du serveur** — avant la release elle vaut 0.1.0 (la page resterait fausse), et après
  une release `--only server` elle nommerait une extension jamais publiée ; une **nouvelle raison** de refus avec son
  texte — l'extension 0.1.0 publiée ne la connaît pas.

### 7. La compatibilité vérifiée dans les deux sens (2026-11-30)

L'utilisateur : « il doit y avoir une cohérence dans les deux sens : si on a une extension trop en avance sur le
serveur, alors l'extension doit afficher une erreur de compatibilité avec un serveur outdated en refusant de s'y
connecter pour cette raison. »

- **Le serveur dit son protocole** : `ServerVersions` (ce que portent `hello` et les refus `outdated` et `protocol`)
  gagne `protocol`, la version du protocole du serveur ; `Hello.protocol`, qui le disait seul, est retiré (une seule
  place). Un refus `protocol` d'une extension **plus récente** nomme la version minimale configurée telle quelle
  (`protocolMinimum` ne vaut que pour une extension plus ancienne, décision 6).
- **Le panneau compare** : un refus `protocol` dont le protocole est plus ancien que le sien → page bloquante « Le
  serveur n'est pas encore à jour » : la version de l'extension et celle du serveur, « un admin du serveur doit le
  mettre à jour », ni lien de téléchargement ni « Mets l'extension à jour ». Sinon (le protocole du serveur plus récent,
  ou `outdated`) → « Mets l'extension à jour », comme avant.
- **Pas de reconnexion en boucle** : comme toute page bloquante (`fatal`), le panneau ferme sa connexion au refus et
  ne réessaie pas seul (Socket.IO ne relance pas une connexion fermée) ; un bouton « Réessayer » tente une fois, à la
  demande, une fois le serveur mis à jour.
- **Le serveur 0.1.0** (protocole 1, en production jusqu'au déploiement de la 0.2.0) refuse sans `protocol` : un refus
  sans ce champ est lu comme le protocole 1 — le seul serveur qui ne l'envoie pas. C'est le cas réel le plus proche :
  l'extension 0.2.0 publiée avant que le déploiement du serveur soit approuvé, ou une construction de développement
  contre la production.
- **Rejeté** : une nouvelle raison (`server-outdated`) — un serveur déjà déployé ne la connaît pas (le 0.1.0 dit
  `protocol`), le panneau devrait comparer de toute façon ; une seule règle, la comparaison, couvre tous les serveurs.
- **Pas de version minimale du serveur côté extension** : le protocole est le seul contrat entre les deux. Une
  version du serveur ne dit pas ce qu'il parle (une release `--only extension` passe la version de l'extension devant
  celle du serveur sans rien changer au fil ; une construction de développement n'a pas de numéro significatif), et la
  décision 8 relève le protocole pour tout ce qu'une extension installée ne peut pas suivre. Reste un cas que le
  numéro ne voit pas : une extension plus récente, du **même** protocole, qui utilise une intention que le serveur
  pas encore déployé ne connaît pas — sa réponse ne vient pas (« Le serveur ne répond pas. ») le temps d'approuver le
  déploiement d'une release « tout » (question ouverte).

### 8. Quand relever `PROTOCOL_VERSION` (2026-11-30)

L'utilisateur demande si le garde-fou doit être nuancé : un ajout ou un correctif du serveur qui touche le protocole
n'appelle pas toujours une nouvelle version minimale. La règle :

- **La question** : une extension déjà installée, de ce protocole, fonctionne-t-elle encore correctement avec le
  nouveau serveur ? Non → `PROTOCOL_VERSION` augmente ; oui → elle ne bouge pas.
- **On relève** : un champ retiré, renommé, ou devenu obligatoire dans ce que le serveur lit (le corps d'une
  intention, la poignée de main) ; une valeur dont le sens ou le type change ; une intention, ou une valeur d'une
  intention, que le serveur refuse désormais ; un événement ou un champ que l'extension lit, retiré, renommé ou changé
  de sens ; une nouvelle valeur d'un ensemble fermé qu'elle lit et ne saurait pas afficher (une activité, un type
  d'événement qu'elle doit appliquer pour rester juste).
- **On ne relève pas** : un nouvel événement, un nouveau champ d'une vue ou une nouvelle intention qu'elle ignore ou
  n'utilise pas ; une capacité facultative du serveur ; un correctif du serveur seul ; un nouveau champ facultatif d'un
  changement partiel (absent : inchangé, décision 5).
- **Avec la décision 5** : une valeur toujours envoyée est obligatoire, donc **un champ ajouté à une intention et
  toujours envoyé est un changement incompatible** — on relève. Il n'est jamais rendu facultatif « pour ne rien
  casser » (l'artefact que la décision 5 interdit) : soit le protocole augmente, soit le changement attend le
  prochain qui l'augmente.
- **Conséquence** : un changement qui ne relève pas le protocole n'a pas de nouvelle version minimale ; le garde-fou
  (`tools/release-guard.mjs`) ne réagit qu'à la **valeur** de `PROTOCOL_VERSION` (celle du dernier tag contre celle de
  l'arbre), vérifié le 2026-11-30 : une release patch ou minor sans ce changement passe, `--min-extension` reste un
  choix. Rien n'est publié depuis la 0.1.0 : les changements de ce changement restent dans le protocole 2.
- Une liste de contrôle courte en commentaire de `PROTOCOL_VERSION` (`constants.ts`) ; la règle dans `RELEASE.md`.

### 9. `ActivityChoice` en union par activité (2026-11-30)

Décision de l'utilisateur : une union discriminée par `activity`, chaque variante avec exactement ses champs, plutôt
que trois champs facultatifs qui laissent passer « un sondage avec un jeu de cartes ».

| Variante | Champs | `null` |
|---|---|---|
| `chat`, `poll`, `wheel`, `lowtide` | `activity` seul | — |
| `disk` | `mode` : `DiskMode \| null` | le Demi-disque garde son mode (le choix « Activité » de l'hôte, qui ne dit pas de mode) |
| `cards` (Trou du cul, Hold'em, Coinche) | `cardGame`, obligatoire | — (une table de cartes joue toujours un jeu ; le choix « Activité » de l'hôte envoie ~~le premier, le Trou du cul, comme le défaut d'avant~~ le jeu de la table depuis le 2026-11-30, `update-chat-commands`) |
| `cards` + `cardGame: 'tarot'` | ~~`tarotPlayers` : `4 \| 5 \| null`~~ | ~~la table garde son nombre de places pour le Tarot~~ |
| `cards` (chaque jeu, depuis le 2026-11-30, `update-chat-commands` décision 8) | `cardGame`, `players` : un des nombres de places du jeu, ou `null` | la table garde son nombre de places pour ce jeu ; remplace `tarotPlayers` (migration `0008`) |

Le choix est le même type partout : l'intention `activity:choose`, l'activité jouée (`RoomState.activity`,
l'événement `activity`), les règles du salon (`rooms.rules.activity`, jsonb), le choix d'un vote (`data.vote.choice`).
`cardGameOf` et `scoreKey` lisent l'union (le jeu d'une autre activité : le premier, comme avant).

**Données gardées** :
- **Règles des salons** : la migration `0005` réécrit `rooms.rules.activity` dans sa variante — un Demi-disque sans
  mode prend `mode: null`, des Cartes sans jeu `cardGame: 'tdc'` (ce qu'elles jouaient), un Tarot sans places
  `tarotPlayers: null`, les champs d'une autre variante sont retirés, une activité inconnue devient le Chat. **Rien
  n'est perdu** : chaque salon garde l'activité et le format qu'il jouait. Aucune lecture prudente ne reste : le
  serveur lit les règles telles que la migration les laisse.
- **Votes** (`messages.data.vote.choice`) : non migrés. Le choix d'un vote accepté est lu dans le vote en mémoire,
  lancé par ce serveur (un vote ouvert au redémarrage est annulé, décision 4) ; la carte d'un vote clos ne lit que son
  libellé et son résultat. Les anciens disparaissent avec la purge des 30 jours.
- Rejeté : remettre les règles au Chat (plus simple, mais perd l'activité de chaque salon sans raison, la conversion
  tenant en une requête).

## Risks / Trade-offs

- [0.1.0 bloquée jusqu'à sa mise à jour] → voulu ; la page donne le lien, et « Ton compte et tes salons sont gardés sur
  le serveur ».
- [Le texte du refus avant `--min-extension`] → résolu le 2026-11-30 (décision 6) : la page nomme la 0.2.0, et la
  release ne peut plus oublier `--min-extension` quand le protocole change.
- [Une extension d'un protocole **plus récent** que le serveur (une construction de développement contre la
  production)] → résolu le 2026-11-30 (décision 7) : « Le serveur n'est pas encore à jour ».
- [Une extension plus récente du même protocole qui utilise une intention que le serveur déployé n'a pas encore] →
  « Le serveur ne répond pas. » le temps du déploiement (décision 7, question ouverte).
- [Un champ devenu obligatoire oublié par un producteur] → refusé (« Demande invalide ») ; le panneau est vérifié à la
  compilation (`IntentArgs`), les tests serveur envoient chaque champ.
- [Un test ou un client qui envoie sans `mentions`] → refusé (« Demande invalide ») : les tests serveur envoient
  `mentions: []`, le panneau toujours sa liste.

## Migration Plan

Une migration de données (2026-11-30, décision 9) : `0005`, les règles des salons dans la forme de l'union, rien de
perdu. À la prochaine release (décidée par l'utilisateur, 2026-11-30 : la 0.2.0, pas 1.0.0) :
`pnpm release 0.2.0 --min-extension`, portée « tout » (le serveur et l'extension changent ensemble). Retour arrière : le tag précédent
(l'image du serveur de chaque version reste sur GHCR) — l'extension 0.1.0 rejoue alors ; les règles migrées restent
lisibles par le serveur 0.1.0 (un `null` y vaut l'absence).

## Open Questions

Voir la proposition (l'alias par salon ; une extension plus récente du même protocole contre un serveur pas encore
déployé). Tranchés le 2026-11-30 : le serveur en retard (décision 7), `ActivityChoice` en union (décision 9).
