## Why

Le Sondage est devenu une **application personnelle** (changements `add-personal-apps` et `add-poll-app`) : chacun
prépare un sondage dans son coin et l'envoie dans le chat, où tous y répondent. L'utilisateur l'a validée
(2026-12-02) ; l'**activité de groupe** « Sondage » (l'hôte seul prépare, la scène de tout le salon occupée, un
sondage continué dans le chat au changement d'activité) fait désormais double emploi. `add-poll-app` prévoyait son
retrait « plus tard, un changement à part » : c'est celui-ci. Elle pourra revenir si un usage apparaît, pas
maintenant.

## What Changes

- **Plus d'activité Sondage** : ni dans la fenêtre « Choisir l'activité », ni par `/activity sondage` (« Activité
  inconnue »), ni dans l'onglet Partie (plus de « Paramètres du sondage » : temps de réponse, résultats secrets), ni sur
  la scène. Les activités du salon : Chat, Demi-disque, Roulette, Cartes, intégrations web.
- **Plus de sondage continué depuis l'activité** : il n'y a plus d'activité pour en laisser un ouvert. Les sondages
  du chat déjà écrits (y compris ceux qu'un changement d'activité avait continués) restent lisibles et se ferment à
  leur heure, comme tout sondage du chat.
- **Le Sondage du chat ne change pas** : envoyé depuis l'application (`poll:post`), sa carte, ses réponses, son
  minimum, ses règles de fin, ses résultats selon le type et le départage par l'auteur.
- **Réglages de départ du compositeur** : il n'y a plus de réglages du Sondage de l'hôte à reprendre ; la durée et le
  secret partent de **5 min, nominatif** (les anciennes valeurs par défaut de l'activité), puis restent ceux du dernier
  envoi tant que l'application est ouverte.
- **Protocole** (`PROTOCOL_VERSION` reste 2 : rien n'est publié depuis, la prochaine version est 0.2.0 avec
  `--min-extension`) : retirés le choix `{ activity: 'poll' }`, `ACTIVITY_NAMES.poll`, `RoomState.poll`, l'événement
  `poll`, la vue `PollView` et les intentions `poll:settings`, `poll:publish`, `poll:next` ainsi que les anciennes
  `poll:answer` et `poll:end` de l'activité. Les intentions du sondage du chat prennent les noms libérés :
  `poll:chat-answer` → **`poll:answer`**, `poll:chat-end` → **`poll:end`** (avec `poll:post`, les trois intentions du
  seul sondage qui reste). Les types du sondage lui-même sortent de `PollView` : `PollContent` (la question, le type,
  les choix et leurs images) et `PollOutcome` (le classement).
- **Données** : une migration (`0009_remove_poll_activity`) remet au Chat un salon resté sur le Sondage et efface ses
  réglages (`rules.poll`) et son sondage en cours (`rules.live.poll`).

## Impact

- Specs : `poll-activity` (quatre exigences de l'activité retirées, l'égalité départagée par l'hôte retirée au profit
  du départage par l'auteur, cinq exigences récrites sans l'activité ni l'hôte) ; `game-panels` (« Tiroir droit Profil
  / Extension / Partie » sans le Sondage). Mentions corrigées sur place, sans changer de règle (un exemple ou une
  liste qui citait l'activité) : `define-game-concept` (`roulette-activity`, `chat-activity`), `update-chat-commands`
  (`chat-activity`, `card-games`, `code-architecture`), `update-protocol-v2` (`code-architecture`),
  `refactor-architecture` (`ui-library`, `code-architecture`), `add-mentions`, `add-message-edit`, `add-message-times`,
  `add-unread-badge` (« sondage continué » → « sondage du chat »), `openspec/config.yaml` (le contexte).
  `plan-slopesque-v1` ne cite le Sondage que comme règles pures et réponses secrètes : toujours vrai.
- `packages/shared` : `protocol/poll.ts`, `protocol/room.ts`, l'instantané des exports et des schémas.
- `apps/server` : `activities/poll/` n'est plus une activité (`poll.service.ts` supprimé ; restent les sondages du chat
  : `ChatPolls`, `PollDrafts`, la passerelle de `poll:post`, `poll:answer`, `poll:end`), migration `0009`, tests.
- `apps/web` : la scène, les actions et les réglages du Sondage supprimés (`PollStage`, `PollActions`, `PollSettings`,
  `PollWheel`), la tuile du sélecteur, `/activity sondage`, l'onglet Partie ; le compositeur et la carte du chat
  gardés.
- `tests/e2e` : la suite `polls` sans l'activité (ses étapes du chat et de l'application gardées), `run` sans le
  Sondage.

## Questions ouvertes

- `/activity sondage` répond « Activité inconnue » comme pour un nom inconnu. Faut-il plutôt une aide (« Le Sondage
  est une application : ouvre-la depuis le lanceur ») ?
- Le compositeur part de 5 min, nominatif. Faut-il retenir les derniers réglages d'un envoi à l'autre au-delà de
  l'application ouverte (sur l'appareil) ?
