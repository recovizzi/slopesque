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
renvoie plus ni de type mort : un champ que chaque message porte est obligatoire (nul quand il est vide de sens), et un
changement qu'une extension installée ne peut pas suivre MUST augmenter `PROTOCOL_VERSION`. Le serveur MUST refuser un
client d'une autre version (« Mets l'extension à jour », realtime-sync) ; la release qui publie le changement MUST
relever la version minimale de l'extension (`pnpm release major --min-extension`), pour que la page dise quelle
version télécharger. Ce que le panneau garde du fil sur l'appareil (le chat gardé, ses 300 derniers messages) MUST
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
- **WHEN** la version qui porte le protocole 2 est publiée avec `--min-extension`
- **THEN** le serveur refuse les extensions plus anciennes qu'elle, et la page dit « il demande la <cette version> ou
  plus récente »

#### Scenario: Le chat gardé sous une autre version
- **WHEN** j'ouvre le panneau après la mise à jour de l'extension vers un nouveau protocole
- **THEN** le chat gardé par l'ancienne version n'est pas lu (il est effacé de l'appareil) et le salon charge ses
  messages depuis le serveur

#### Scenario: Un champ que chaque message porte
- **WHEN** le serveur envoie un message jamais modifié, sans image ni aperçu
- **THEN** `editedAt`, `media`, `preview` et `data` y sont présents et nuls, et l'intention qui l'a envoyé portait sa
  liste de mentions, vide
