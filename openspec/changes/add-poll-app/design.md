## Context

Le sondage du chat existait déjà (`ChatPolls`), né seulement d'un sondage de l'activité laissé ouvert à un changement
d'activité ; ses minuteurs étaient réarmés par l'activité (`PollActivity.restore`) et sa vue était la même pour tous
(qui a répondu, pas quoi). L'application Sondage en fait le chemin principal.

## Decisions

### 1. Un service partagé pour construire un sondage

`PollDrafts.build(rt, v)` : les images des choix retrouvées (image téléversée pour le sondage, sticker du salon, lien
d'un GIF), la question et les choix vérifiés (`Poll.ready`, 2 choix au moins) ; `keep(v, ms)` : les images gardées
jusqu'à la fin du sondage. `poll:publish` (l'activité) et `poll:post` (le chat) l'appellent tous deux.

### 2. Les sondages du chat, indépendants de l'activité

`ChatPolls` garde ses sondages ouverts par identifiant de message (`Map<id, { roomId, cp, timer }>`), pas dans un
emplacement du salon : au démarrage du serveur (`onApplicationBootstrap`) il relit les messages `poll` encore ouverts
et réarme leurs minuteurs. Un sondage se ferme donc à son heure même si son salon n'est pas en mémoire (personne n'y
est revenu) : son message est réécrit, sa ligne « terminé » écrite ; ils seront lus au retour. Salon en mémoire : les
événements partent aussitôt. Rejeté : un crochet de chargement de salon dans le noyau (`RoomLoader`), qui aurait dû
nommer un service des activités.

### 3. Vues par joueur

La vue d'un sondage du chat porte `mine` (ma réponse, pour la garder visible). Le message stocké reste le même pour
tous ; seule sa vue change :
- **événements** : `message` et `message-updated` d'un sondage partent par `RoomEvents.emitEach` (une vue par joueur,
  un seul numéro de séquence) : la vue commune est construite une fois (réactions, citation), puis `chatPollView(cp,
  moi)` y est posée pour chacun ;
- **historique** (entrée dans le salon, page plus ancienne, reprise) : `ChatService.views(rows, moi)` construit la
  vue de chaque sondage pour celui qui demande ; les autres messages n'en dépendent pas (`moi` = `null` pour une vue
  diffusée à tous, jamais celle d'un sondage).

### 4. Ce que montre la vue

`chatPollView(cp, moi)` : `count` toujours ; `answered` (qui a répondu) seulement si les résultats ne sont pas
secrets ; `mine` ; `validated` (`count ≥ min`) ; fermé : les réponses et le classement (en secret : réponses sous des
alias `r0`, `r1`… rangées par valeur, pas par ordre d'arrivée, classement sans noms). Un ancien message (avant ce
changement : `host`, `round`, sans `min`) est lu avec son hôte pour auteur et un minimum de 1.

### 5. Minimum par défaut

`defaultMin(enLigne, membres) = clamp(ceil(enLigne / 2), 1, membres)` (`chat-poll-rules.ts`, pur, testé), `enLigne` =
les joueurs connectés à l'envoi (l'auteur compris), `membres` = tous les membres du salon ; un minimum choisi est
borné de même. Le panneau calcule le même défaut pour l'afficher (`model.ts`).

### 6. Le compositeur

`PollComposer` ne lit du store que le salon (stickers, membres, réglages du Sondage) ; son brouillon et ses réglages
d'envoi vivent dans son état React : la coque des applications le garde monté (masqué) tant que l'application est
ouverte, d'où « brouillon gardé tant que l'application est ouverte ». Le minimum reste « par défaut » (`null`,
recalculé par le serveur à l'envoi) tant que le joueur n'y touche pas.
