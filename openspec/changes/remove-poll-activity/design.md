## Context

L'activité Sondage (`PollActivity`, `@RoomActivity()`) et les sondages du chat (`ChatPolls`, `add-poll-app`) partagent
un module serveur (`activities/poll/`), un fichier du protocole (`protocol/poll.ts`), les règles pures
(`packages/engines`, `Poll`) et une bonne partie de l'interface (`features/poll/` : la composition, la réponse, les
résultats, le gradient). Le retrait garde tout ce que sert le sondage du chat et supprime le reste.

## Decisions

### 1. Le module `activities/poll/` reste, sans activité

Il devient un module « sans activité », comme `effects/` et `palmares/` : `ChatPolls`, `PollDrafts`, la passerelle.
Rejeté : le déplacer dans `src/chat/` — un déplacement de fichiers sans gain de règle, qui grossirait la revue ; le
sondage du chat dépend des services du salon (`RoomMembers`, `RoomVoice`) comme les autres modules d'`activities/`.
`validAnswer` (`answers.ts`) reste à part : une règle pure, testée sans Nest.

### 2. Les intentions du sondage du chat prennent les noms libérés

`poll:chat-answer` → `poll:answer`, `poll:chat-end` → `poll:end`. Avec un seul sondage, le préfixe « chat » ne
distingue plus rien. Le protocole 2 n'est pas publié et la compatibilité avec 0.1.0 est levée : pas de version de
protocole de plus. Rejeté : garder les anciens noms (une asymétrie durable pour éviter un renommage sans risque).

### 3. Les types du sondage sortent de la vue de l'activité

`ChatPollView` s'écrivait avec `PollView['poll']` et `PollView['outcome']`. Ils deviennent `PollContent` et
`PollOutcome`, exportés du protocole ; `PollView` disparaît. Rejeté : garder `PollView` pour ses seuls sous-types.

### 4. Une migration plutôt qu'un repli au chargement

`0009_remove_poll_activity.sql` remet au Chat un salon dont `rules.activity` est le Sondage et retire `rules.poll`
et `rules.live.poll`. `activityOf` lit `rules.activity` sans le valider : sans migration, un salon resté sur le
Sondage aurait une activité que plus aucun module ne joue (aucune scène, un choix refusé par le schéma). Rejeté : un
repli dans `activityOf` — un garde-fou permanent pour une donnée qu'une migration corrige une fois. Redis ne garde
aucun salon (cache seulement).

### 5. Les anciens messages de sondage restent lisibles

Un sondage continué depuis l'activité, écrit par le serveur 0.1.0 (`host`, sans `min`), se lit toujours par
`storedPoll` (son hôte pour auteur, un minimum de 1) jusqu'à la purge des 30 jours ; ses minuteurs sont réarmés au
démarrage comme pour tout sondage du chat.

### 6. Les réglages de départ du compositeur

`firstSettings()` ne lit plus le salon : 5 min, nominatif, minimum par défaut. Rejeté : un réglage par salon ou par
compte — rien ne le demande ; la question est ouverte (proposal).
