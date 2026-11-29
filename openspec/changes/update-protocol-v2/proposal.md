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

- **Le texte du refus avant la release** : tant que la version minimale du serveur reste « 0.1.0 » (rien n'est publié
  avant la prochaine release), l'extension 0.1.0 refusée pour son protocole lit « il demande la 0.1.0 ou plus
  récente ». La release avec `--min-extension` corrige ce texte ; un serveur de cette branche n'est déployé que par
  elle. À trancher par l'utilisateur s'il veut, en plus, qu'un refus de protocole donne toujours la version du serveur
  comme minimum.
- **Alias par salon** (CHAT-001, `add-mentions`) : devenu possible sans contrainte de compatibilité ; l'utilisateur a
  validé l'identifiant de compte actuel, à rouvrir seulement s'il le souhaite.

## Impact

- `packages/shared` : `constants.ts` (`PROTOCOL_VERSION = 2`), `protocol/chat.ts`, `protocol/room.ts` ; instantané
  `protocol.test.ts` (la version, les cinq schémas où `mentions` devient obligatoire).
- `packages/engines` : `votes.ts` (`VoteKind` sans `'host'`) et son test.
- `apps/server` : `chat/message-views.ts` (tous les champs posés), `chat/chat.gateway.ts`,
  `chat/chat-room.service.ts`, `chat/library.service.ts` (les mentions toujours reçues), `rooms/votes.service.ts`
  (commentaire) ; tests serveur (`mentions: []` dans les envois, `host:ask`).
- `apps/web` : `lib/chat-cache.ts` (clé par version, les autres effacées), `features/chat/composer/useSend.ts` (les
  mentions toujours envoyées), `features/chat/model.ts` (`Quote.mentions` lu tel quel) ; fixtures des tests.
- Données : aucune migration (voir `design.md`, décision 4).
- Docs : `RELEASE.md` (la prochaine release : `major --min-extension`).
- Release : la prochaine, décidée par l'utilisateur, doit être `pnpm release major --min-extension` ; rien n'est
  publié par ce changement.
