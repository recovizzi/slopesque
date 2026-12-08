## Why

Les noms du protocole ont grandi domaine par domaine, chacun avec sa façon : préfixe au pluriel pour les Paquets
(`decks:*`) et au singulier ailleurs (`proposal:*`, `sticker:*`), retrait dit `delete` ici et `remove` là, réglages
nommés tantôt par un nom (`cards:bots`, `disk:rules`), tantôt par un verbe (`wheel:set`, `profile:update`), marque
`scd` héritée de la maquette à côté de `slp`, abréviations (`q`, `pts`, `secs`, `pic`, `fx`), un même nom pour deux
choses (`from` : l'auteur d'un message, l'angle de départ de l'aiguille ; `credit` : un nombre, un identifiant ; `yes` :
un booléen, une liste) et un champ qui garde le nom d'une activité supprimée (`hostEdge`). L'audit ARCH-004 (A4-80,
A4-81, A4-102) proposait de geler les noms et d'écrire la règle pour les suivants. L'utilisateur décide autrement
(2026-12-07, `DECISIONS.md` d'ARCH-004) :

- A4-80 : « Corriger dès maintenant pour être propre avant la release. Pensez aussi à mettre à jour les specs pour pas
  les rendre incohérent et créer une norme interne que je te laisse définir sur les règles de nommage et formatage
  pour les 'noms'. »
- A4-81 : « il n'est pas obligatoire de mentionner un utilisateur dans un rich text mais il y a forcément un auteur,
  attention à la définition de la règle par rapport à cela, si c'est cohérent alors je valide de rendre la présence
  obligatoire. »
- A4-102 : « Faire dès maintenant pour nettoyer la base dès maintenant tant que l'on peut toujours reset la base au
  besoin avant de sortir une release avancé. »

Le protocole 2 n'est pas publié (la 0.2.0 part avec `--min-extension`, `update-protocol-v2`) : c'est le dernier moment
où renommer ne coûte qu'un lot de changements mécaniques, vérifiés par le compilateur et les tests.

## What Changes

- **Une convention de nommage du fil** (`design.md`, décision 2 ; exigence « Noms sur le fil », `code-architecture`) :
  la forme `domaine:verbe[-complément]` de chaque intention, des domaines au singulier (ou la clé d'une activité), une
  **liste fermée de verbes**, un sens par verbe ; les évènements nommés par un nom ; les champs en camelCase anglais,
  sans abréviation hors d'une courte liste permise ; les booléens, les identifiants, les nombres, les instants et les
  durées, les codes, les valeurs des catalogues, les messages de l'extension ; ce qui distingue une réponse d'un
  évènement diffusé. Chaque règle suit ce que fait déjà la majorité des noms.
- **Le renommage complet** (`design.md`, décision 3, la table) : 42 intentions sur 87, 2 évènements, 45 champs (et un
  retiré, doublon), 5 noms de messages ou de valeurs de l'extension ; un garde-fou (`protocol-names.test.ts`) refuse
  ensuite un nom hors de la convention.
- **A4-81** : dans un message de type `doc`, `mentions` et `participants` deviennent **obligatoires** :
  `mentions` est une liste, **vide** quand le document ne mentionne personne ; `participants` commence toujours par
  **l'auteur** du document, suivi des participants figés pour un « @activity » (décision 4).
- **A4-102** : `hostEdge` devient `authorEdge`, sur le fil **et en base** ; une migration Drizzle réécrit les
  sondages gardés (décision 5), avec les autres noms gardés en base que la table renomme.
- **Ce qui ne change pas, et pourquoi** (décision 6) : les noms gardés sur l'appareil ou par l'extension (clés de
  `chrome.storage`, mémoire des applications, IndexedDB, commandes du manifeste), le vocabulaire des jeux de cartes
  (états des moteurs envoyés tels quels), le document riche (noms de Tiptap), les clés de catalogue gardées partout
  (`tdc`, `amphi`), les plages de texte des mentions (`at`, `len`), les noms des colonnes SQL.
- **`PROTOCOL_VERSION` reste 2** (décision 7) : rien n'est publié depuis la 0.1.0.
- **Les specs** qui nomment un nom renommé sont mises à jour (décision 8) : trois exigences modifiées ici, trois
  ajoutées ; les `design.md`, `proposal.md` et `tasks.md` des autres changements restent l'histoire de leur temps.

Phase A (ce commit) : la convention, la table et les tâches, sans code. Phase B : le renommage, une fois fusionnés
les autres lots web d'ARCH-004, pour qu'il porte sur le code final (`tasks.md`).

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `code-architecture` : « Noms sur le fil » et « Noms gardés en base, renommés avec le fil » ajoutées ; « Protocole
  sur le fil figé » (`update-protocol-v2`) et « Catalogue unique des activités et des jeux » (`refactor-architecture`)
  modifiées (les noms d'intentions qu'elles citent).
- `chat-notifications` (`add-unread-badge`) : « Compte de la bulle par le serveur » modifiée (`after`,
  `mentionCount`).
- `richtext-app` (`add-richtext-app`) : « Données d'un document envoyé » ajoutée (A4-81).

## Impact

- `packages/shared` : `protocol/**` (noms des intentions, des champs), `server-events.ts` (`fx` → `effect`),
  `panel-wire.ts`, `media-wire.ts` (`FRAME_NAME_PREFIX`), `youtube-player.ts`, `unread.ts` ; les deux instantanés
  (`protocol.test.ts.snap`, `protocol-views.test.ts.snap`) ; un nouveau test des noms.
- `packages/engines` : `poll.ts` (`authorEdge`, `pictures`), `votes.ts` (`yesVoters`, `noVoters`, `deadline`),
  `wheel.ts` (`startAngle`), `proposals.ts` (`othersAverage`) et leurs tests. Les jeux de cartes ne bougent pas.
- `apps/server` : les passerelles (`@SubscribeMessage`), les vues, les tests ; une migration de données (sondages,
  votes, aperçus de liens, palmarès, choix d'activité) et son test dans `test/migrations.test.ts` ; la clé du cache
  Redis des aperçus de liens.
- `apps/web` : chaque `request(...)`, les lecteurs des vues et des évènements, les tests ; la clé du chat gardé sur
  l'appareil (une forme de plus sous le même protocole).
- `apps/extension` : `panel-core.js` (`slp-panel-close`, `slp-panel-media`), `kept-icon.js`, `media-bridge.js` (le
  préfixe des cadres), `unread.js` (`after`, `mentionCount`).
- `tests/e2e` : ce qui lit un nom du fil (rare : les suites passent par l'interface).
- Docs : `ARCHITECTURE.md` (les noms cités), `CLAUDE.md` si un nom cité change ; les specs listées en décision 8.
- Données : une migration (décision 5) ; les colonnes SQL gardent leur nom ; rien à faire sur l'appareil hors du chat
  gardé.
- Release : aucune nouvelle contrainte, la 0.2.0 part déjà avec `--min-extension`.
