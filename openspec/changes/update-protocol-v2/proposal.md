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
- **Troisième série, décidée le 2026-11-30** (tâche ARCH-003) :
  - **la compatibilité vérifiée dans les deux sens** : le refus du serveur porte la version de son protocole ; une
    extension d'un protocole plus récent que le serveur affiche « Le serveur n'est pas encore à jour » (sa version,
    un admin doit le mettre à jour), sans lien de téléchargement, et ne s'y connecte pas (`design.md`, décision 7) ;
  - **quand relever `PROTOCOL_VERSION`** : seulement pour un changement qu'une extension installée ne peut pas suivre
    (un champ ajouté et toujours envoyé dans une intention en est un) ; un ajout qu'elle ignore ou un correctif du
    serveur ne le relève pas, donc pas de nouvelle version minimale ni de garde-fou (décision 8, `RELEASE.md`) ;
  - **`ActivityChoice` en union par activité**, les règles des salons migrées sans perte (décision 9).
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
- ~~**Le serveur en retard**~~ : tranché le 2026-11-30 (décision 7) — « Le serveur n'est pas encore à jour ».
- ~~**`ActivityChoice` en union par activité**~~ : tranché le 2026-11-30 (décision 9) — l'union, les règles migrées.
- **Une extension plus récente du même protocole** qui utilise une intention que le serveur pas encore déployé ne
  connaît pas : « Le serveur ne répond pas. » le temps d'approuver le déploiement (décision 7). Le voir à la connexion
  demanderait que le serveur annonce ce qu'il sait faire (à décider, si le cas se présente).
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
- 2026-11-30 (troisième série) : `packages/shared` (`ServerVersions.protocol`, `Hello` sans `protocol`,
  `activityChoice` en union, `cardGameOf` et `scoreKey` sur l'union, la liste de contrôle de `PROTOCOL_VERSION`) ;
  `apps/server` (`connection.gateway.ts`, les activités et leurs tests, la migration `0005`) ; `apps/web`
  (`pages/FatalPage.tsx` : la page « Le serveur n'est pas encore à jour », `net.ts`, les producteurs du choix) ;
  instantané (le schéma de `activity:choose`).
- `apps/web` : `lib/chat-cache.ts` (clé par version, les autres effacées), `features/chat/composer/useSend.ts` (les
  mentions toujours envoyées), `features/chat/model.ts` (`Quote.mentions` lu tel quel) ; fixtures des tests.
- Données : aucune migration des messages (voir `design.md`, décision 4) ; les règles des salons migrées (`0005`,
  décision 9).
- Docs : `RELEASE.md` (la prochaine release : `0.2.0 --min-extension` ; le garde-fou ; d'où vient la version minimale).
- Release : la prochaine, décidée par l'utilisateur, doit être `pnpm release 0.2.0 --min-extension` ; rien n'est
  publié par ce changement.
