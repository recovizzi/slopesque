## MODIFIED Requirements

### Requirement: Protocole sur le fil figé
Le protocole sur le fil (noms des intentions et des événements, forme des données, constantes partagées) SHALL être
celui d'**une seule version**, `PROTOCOL_VERSION` (`packages/shared/src/constants.ts`), que le serveur et l'extension
construits ensemble partagent : une réorganisation du code MUST NOT le changer. `packages/shared` MUST le figer par un
test d'instantané (`src/protocol.test.ts` et `src/__snapshots__/`) : la liste triée des intentions, l'empreinte JSON
Schema de chaque schéma d'intention (`z.toJSONSchema`, en entrée), les noms exportés à l'exécution par le paquet, et la
valeur de `PROTOCOL_VERSION` et de chaque constante exportée. Un changement du fil MUST être voulu : il met à jour
l'instantané dans le même commit.

Décision de l'utilisateur (2026-11-29) : la compatibilité avec une extension déjà publiée n'est plus une contrainte de
forme. Le protocole MUST NOT garder pour elle de champ facultatif « pour ne rien casser », de valeur que le serveur ne
renvoie plus ni de type mort, et un changement qu'une extension installée ne peut pas suivre MUST augmenter
`PROTOCOL_VERSION` — un champ retiré, renommé ou devenu obligatoire dans ce que le serveur lit (un champ ajouté à une
intention et toujours envoyé en est un), un sens ou un type changé, une intention ou une valeur que le serveur refuse
désormais, un événement ou un champ que l'extension lit retiré ou changé, une valeur d'un ensemble fermé qu'elle ne
saurait pas afficher. Un changement qu'elle suit — un événement, un champ ou une intention qu'elle ignore ou n'utilise
pas, une capacité facultative du serveur, un correctif du serveur seul — MUST NOT l'augmenter (2026-11-30) : il
n'appelle ni nouvelle version minimale ni le garde-fou de `pnpm release`, qui ne réagit qu'à la valeur de
`PROTOCOL_VERSION`. **Une valeur toujours envoyée n'est jamais facultative** (2026-11-30) : un champ MUST être
obligatoire — `null`, `''`, `false` ou `[]` quand il est vide de sens — sauf si son absence dit ce qu'aucune valeur ne
dit (un changement partiel, une façon parmi plusieurs, la version d'un client d'avant les versions, une donnée ouverte
lue sans confiance) ; un champ propre à une variante MUST passer par une union discriminée — ainsi le choix d'une
activité (`ActivityChoice`), une variante par activité, gardé sous cette forme dans les règles des salons. Le serveur MUST refuser un
client d'une autre version (« Mets l'extension à jour », realtime-sync) et MUST NOT y nommer une version minimale que
l'extension refusée a déjà : la version minimale configurée (`MIN_EXTENSION_VERSION`, sinon celle gravée à la release)
quand elle la dépasse, sinon la première version incompatible après la sienne (avant 1.0 la mineure suivante, ensuite
la majeure). La release qui publie un changement de protocole MUST publier l'extension et le serveur ensemble, relever
la version minimale de l'extension (`--min-extension`) et porter une version incompatible ; `pnpm release` MUST la
refuser sinon (la prochaine : `pnpm release 0.2.0 --min-extension`). Ce que le panneau garde du fil sur l'appareil (le chat gardé, ses 300 derniers messages) MUST
être rangé sous la version du protocole : une autre version ne le relit pas, la recharge depuis le serveur, et
l'efface de l'appareil.

#### Scenario: Un découpage qui change un schéma par mégarde
- **WHEN** une réorganisation change le JSON Schema d'une intention, une constante ou un export du paquet
- **THEN** `pnpm check` échoue sur `protocol.test.ts` et montre la différence

#### Scenario: L'extension 0.1.0 contre le protocole 2
- **WHEN** l'extension 0.1.0 publiée (protocole 1) se connecte à un serveur en protocole 2
- **THEN** le serveur la refuse avant tout salon, et le panneau affiche « Mets l'extension à jour » avec le lien de la
  dernière release

#### Scenario: La release qui publie le protocole 2
- **WHEN** la version qui porte le protocole 2 est publiée avec `pnpm release 0.2.0 --min-extension`
- **THEN** le serveur refuse les extensions plus anciennes qu'elle, et la page dit « il demande la 0.2.0 ou plus
  récente »

#### Scenario: Le refus de protocole avant la release
- **WHEN** l'extension 0.1.0 se connecte à un serveur en protocole 2 dont la version minimale est encore 0.1.0
- **THEN** le refus nomme la 0.2.0 (la première version incompatible après la sienne), jamais la 0.1.0

#### Scenario: Une release qui oublie le changement de protocole
- **WHEN** `PROTOCOL_VERSION` a changé depuis le dernier tag et je lance `pnpm release patch`, `--only extension` ou
  une version sans `--min-extension` (même avec `--dry-run`)
- **THEN** la commande refuse avant le plan, dit pourquoi et donne la commande à relancer

#### Scenario: Le chat gardé sous une autre version
- **WHEN** j'ouvre le panneau après la mise à jour de l'extension vers un nouveau protocole
- **THEN** le chat gardé par l'ancienne version n'est pas lu (il est effacé de l'appareil) et le salon charge ses
  messages depuis le serveur

#### Scenario: Un champ que chaque message porte
- **WHEN** le serveur envoie un message jamais modifié, sans image ni aperçu, qui ne répond à rien
- **THEN** `editedAt`, `media`, `preview` et `data` y sont présents et nuls, et l'intention qui l'a envoyé portait sa
  liste de mentions, vide, et `replyTo: null`

#### Scenario: Une enchère de Coinche sans valeur
- **WHEN** le panneau envoie `coinche:say` avec `kind: 'bid'` sans `value` ni `suit`
- **THEN** le serveur refuse la demande (« Demande invalide ») au lieu de la compléter

#### Scenario: Un ajout que l'extension installée ignore
- **WHEN** le serveur gagne un événement ou une intention que l'extension publiée n'utilise pas, ou un correctif seul
- **THEN** `PROTOCOL_VERSION` ne change pas, et `pnpm release patch` (ou `minor`) passe le garde-fou sans
  `--min-extension`

#### Scenario: Un champ ajouté à une intention
- **WHEN** une intention gagne un champ que le panneau envoie toujours
- **THEN** le champ est obligatoire et `PROTOCOL_VERSION` augmente : il n'est jamais rendu facultatif pour garder
  l'extension installée

#### Scenario: Une roulette avec un jeu de cartes
- **WHEN** du code construit le choix `{ activity: 'wheel', cardGame: 'tarot' }`, ou des Cartes sans jeu
- **THEN** il ne compile pas ; envoyé quand même, le serveur refuse des Cartes sans jeu (« Demande invalide ») et ne
  garde d'une Roulette que sa variante (le champ d'une autre retiré à la lecture, comme pour tout schéma du protocole)

#### Scenario: Les règles d'un salon d'avant l'union
- **WHEN** le serveur démarre sur une base dont un salon joue un Demi-disque choisi sans mode, ou des Cartes sans jeu
- **THEN** la migration les réécrit dans leur variante (`mode: null` ; `cardGame: 'tdc'`) et le salon joue la même
  activité qu'avant
