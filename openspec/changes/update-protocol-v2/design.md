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
écrite par `pnpm release --min-extension`), sinon « 0.1.0 ».

## Goals / Non-Goals

**Goals:**
- Un protocole sans reste pour 0.1.0 : champs que chaque message porte obligatoires, valeurs et types morts retirés.
- Une version du protocole qui dit le changement : 0.1.0 refusée proprement, une construction de développement et le
  serveur de développement toujours d'accord.
- Les données gardées (base, Redis, appareil) lues sans surprise sous la nouvelle forme.

**Non-Goals:**
- Publier, étiqueter ou déployer : la release est celle de l'utilisateur (`pnpm release major --min-extension`).
- Revoir les conventions d'origine du protocole qui ne doivent rien à 0.1.0 (`replyTo` et `text` facultatifs dans
  les intentions, `ChatPage.since`, `RoomState.notice`, les champs facultatifs d'un aperçu de lien).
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

`--min-extension` reste nécessaire à la release : sans lui, la version minimale reste « 0.1.0 » et la page de 0.1.0
dirait « il demande la 0.1.0 ou plus récente » ; avec lui, elle nomme la version publiée. Rejeté : se passer de la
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

## Risks / Trade-offs

- [0.1.0 bloquée jusqu'à sa mise à jour] → voulu ; la page donne le lien, et « Ton compte et tes salons sont gardés sur
  le serveur ».
- [Le texte du refus avant `--min-extension`] → la release de ce changement doit relever la version minimale
  (`RELEASE.md`, tâche 4.1) ; question ouverte dans la proposition.
- [Un test ou un client qui envoie sans `mentions`] → refusé (« Demande invalide ») : les tests serveur envoient
  `mentions: []`, le panneau toujours sa liste.

## Migration Plan

Aucune migration de données. À la prochaine release (décidée par l'utilisateur) : `pnpm release major
--min-extension`, portée « tout » (le serveur et l'extension changent ensemble). Retour arrière : le tag précédent
(l'image du serveur de chaque version reste sur GHCR) — l'extension 0.1.0 rejoue alors.

## Open Questions

Voir la proposition (le texte du refus avant la release ; l'alias par salon).
