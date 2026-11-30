## Why

L'extension 0.1.0, publiée pour un essai avec de vrais joueurs, a imposé jusqu'ici une règle : « l'extension 0.1.0
publiée reste compatible » (`refactor-architecture`), d'où des compromis dans le protocole — des champs facultatifs
« pour ne rien casser », une valeur que le serveur ne renvoie plus, un type de vote mort, une version du protocole
inchangée. L'utilisateur décide (2026-11-29, tâche ARCH-003) : « si pour être plus propre on doit ne plus être
compatible avec la release 0.1.0 c'est acceptable et justifiable puisque c'était une gamma […] repartir sur des bases
saines, évolutives et maintenables à long terme. » La compatibilité avec l'extension publiée n'est plus une contrainte
de forme : une version majeure du protocole, et l'extension publiée doit être mise à jour.

## What Changes

- **Règle** (spec `code-architecture`, « Protocole sur le fil figé ») : le protocole est celui d'une seule version,
  `PROTOCOL_VERSION`, partagée par le serveur et l'extension construits ensemble ; il ne garde rien pour une extension
  plus ancienne ; un changement qu'elle ne peut pas suivre augmente la version, et la release qui le publie relève la
  version minimale de l'extension (`--min-extension`). Remplace « le protocole reste celui que lit l'extension
  publiée » et le scénario « l'extension 0.1.0 publiée se connecte à un serveur réorganisé ».
- **`PROTOCOL_VERSION` passe à 2.** Le serveur refuse déjà, à la connexion, un client d'une autre version : l'extension
  0.1.0 (protocole 1) voit « Mets l'extension à jour » et le lien de la dernière release, au lieu du salon.
- **Compromis retirés** :
  - `host:ask` ne déclare plus la valeur `'vote'` (jamais renvoyée depuis `update-host-command`) ;
  - le type de vote `'host'` quitte les moteurs (`VoteKind`) : plus aucun vote d'hôte n'est lancé ;
  - `mentions` devient obligatoire dans `chat:send`, `chat:media`, `chat:gif`, `sticker:send` et `chat:edit` (une
    liste vide quand le message n'en a pas) ;
  - `MessageView` : `editedAt`, `media`, `preview`, `data` et `scope` toujours présents (nuls quand vides) ;
    `Quote.expired` et `Quote.removed`, `MediaView.removed` et `MediaView.gif` toujours présents ;
  - le client lit les mentions d'une citation directement (`Quote.mentions`), sans relecture prudente.
- **Chat gardé sur l'appareil** : rangé sous la version du protocole ; celui d'une autre version n'est plus relu (il
  pouvait avoir l'ancienne forme) et il est effacé de l'appareil.
- **Suites décidées le 2026-11-30** (tâche ARCH-003) :
  - **une valeur toujours envoyée n'est jamais facultative** : `replyTo` et `text` des intentions obligatoires
    (`null` / `''`), et chaque champ facultatif du protocole et des vues des moteurs revu (`design.md`, décision 5) ;
    les paroles de la Coinche et les coups du Hold'em en unions discriminées ; le panneau type le corps de chaque
    intention ;
  - **la version minimale de l'extension toujours juste** sur la page de mise à jour : `MIN_EXTENSION_VERSION`
    (configuration, vide permis) sur la valeur gravée à la release ; un refus de protocole nomme la première version
    incompatible après celle de l'extension (0.1.0 → « 0.2.0 ») ; `pnpm release` refuse un protocole changé sans
    portée « tout », `--min-extension` et une version incompatible (décision 6) ;
  - **la prochaine release est la 0.2.0** : `pnpm release 0.2.0 --min-extension` (pas `major` : le projet est loin de
    1.0).
- **Raisonnements corrigés** dans les changements qui s'appuyaient sur la compatibilité : `add-mentions`,
  `add-message-times`, `add-unread-badge`, `update-host-command`, `add-message-edit`, `refactor-architecture`.

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `code-architecture` (de `refactor-architecture`) : « Protocole sur le fil figé » — une seule version du protocole,
  rien de gardé pour une extension plus ancienne, la version minimale relevée à la release, le chat gardé sur
  l'appareil rangé sous la version.

## Questions ouvertes

- ~~**Le texte du refus avant la release**~~ : tranché le 2026-11-30 (décision 6) — un refus de protocole nomme la
  première version incompatible après celle de l'extension (0.1.0 → 0.2.0), jamais une version qu'elle a déjà.
- **Le serveur en retard** : une extension d'un protocole plus récent que le serveur (une construction de
  développement contre la production) lit « Mets l'extension à jour », à tort. Lui dire que le serveur doit être mis à
  jour demanderait d'envoyer la version du protocole du serveur dans le refus et un texte de plus (à décider).
- **`ActivityChoice` en union par activité** (`mode` du Demi-disque, `cardGame` et `tarotPlayers` des cartes) : plus
  juste que trois champs facultatifs, mais le choix est aussi gardé dans les règles et les votes (jsonb) ; à décider.
- **Alias par salon** (CHAT-001, `add-mentions`) : devenu possible sans contrainte de compatibilité ; l'utilisateur a
  validé l'identifiant de compte actuel, à rouvrir seulement s'il le souhaite.

## Impact

- `packages/shared` : `constants.ts` (`PROTOCOL_VERSION = 2`), `protocol/chat.ts`, `protocol/room.ts` ; instantané
  `protocol.test.ts` (la version, les cinq schémas où `mentions` devient obligatoire). Le 2026-11-30 : `env.ts`
  (`MIN_EXTENSION_VERSION` vide permis), `protocol/handshake.ts` (`protocolMinimum`), `protocol/intents.ts`
  (`IntentArgs`), les domaines du protocole (décision 5) ; instantané (14 intentions, `protocolMinimum`).
- `packages/engines` (2026-11-30) : `Holdem.Move` en union.
- `tools` (2026-11-30) : `release-guard.mjs` et son test (`pnpm test:tools`, dans `pnpm check`), `release.mjs`.
- `.env.example` (2026-11-30) : `MIN_EXTENSION_VERSION`.
- `packages/engines` : `votes.ts` (`VoteKind` sans `'host'`) et son test.
- `apps/server` : `chat/message-views.ts` (tous les champs posés), `chat/chat.gateway.ts`,
  `chat/chat-room.service.ts`, `chat/library.service.ts` (les mentions toujours reçues), `rooms/votes.service.ts`
  (commentaire) ; tests serveur (`mentions: []` dans les envois, `host:ask`).
- `apps/web` : `lib/chat-cache.ts` (clé par version, les autres effacées), `features/chat/composer/useSend.ts` (les
  mentions toujours envoyées), `features/chat/model.ts` (`Quote.mentions` lu tel quel) ; fixtures des tests.
- Données : aucune migration (voir `design.md`, décision 4).
- Docs : `RELEASE.md` (la prochaine release : `0.2.0 --min-extension` ; le garde-fou ; d'où vient la version minimale).
- Release : la prochaine, décidée par l'utilisateur, doit être `pnpm release 0.2.0 --min-extension` ; rien n'est
  publié par ce changement.
