## 1. Spécification

- [x] 1.1 [spec] `poll-activity` : « Sondage continué dans le chat » modifiée ; « Sondage envoyé dans le chat »,
      « Minimum de votes », « Fin d'un sondage du chat », « Carte du sondage dans le chat », « Compositeur du Sondage »

## 2. Protocole

- [x] 2.1 [shared] `poll:post` (la composition de `poll:publish`, plus `seconds`, `secret`, `min`), `LIMITS.polls` ;
      `ChatPollView` (`author`, `min`, `count`, `mine`, `validated`…, toujours envoyés) ; empreintes mises à jour

## 3. Serveur

- [x] 3.1 [server] `PollDrafts` : la construction d'un sondage (validation, images) partagée par `poll:publish` et
      `poll:post`
- [x] 3.2 [server] `ChatPolls` indépendant de l'activité : sondages ouverts par message, réarmés au démarrage ;
      `post` (minimum par défaut, borné), réponse, fin par l'auteur seul, fermeture quand tous ont répondu, auteur qui
      départage, validé ou non
- [x] 3.3 [server] Vues par joueur : `chatPollView(cp, moi)`, `emitEach` pour les messages d'un sondage, historique
      construit pour celui qui le demande
- [x] 3.4 [server] Tests : `poll:post` par un non-hôte, validation, minimum par défaut et borné, fin par l'auteur seul,
      départage par l'auteur, sondages en parallèle, fermeture non validée, limite de débit, `mine` par joueur

## 4. Interface

- [x] 4.1 [web] La carte du chat : pastilles des réglages, jauge du minimum, qui a répondu, ma réponse, fin par
      l'auteur, validé / non validé, texte neutre
- [x] 4.2 [web] Clavier : choix en radio, gradient aux flèches et Entrée, `aria-valuetext`
- [x] 4.3 [web] `PollComposer` (`features/poll/compose/`) : composition, « Envoi dans le chat », résumé, remise à zéro
      gardant durée et secret ; tests
- [x] 4.4 [web] 360 px : gradient 2D à 8 longues propositions lisible dans la carte

## 5. Vérification

- [x] 5.1 [e2e] `polls` adaptée (fin par l'auteur, ma réponse, minimum, clavier) et une étape `poll:post` ; captures
      (choix et gradient 2D avant / après réponse, fermé validé / non validé, 360 px, clair et sombre, compositeur)
- [x] 5.2 `pnpm check`, `pnpm build`, `openspec validate add-poll-app --strict`

## 6. Notes de réalisation (2026-12-01)

- Le compositeur n'a pas encore de place dans le panneau (la coque des applications, `add-personal-apps`, le monte) :
  l'étape e2e `polls/app.mjs` envoie par l'intention `poll:post` sur une connexion Socket.IO du compte de Léa ; le
  formulaire lui-même est couvert par les tests web (`compose/composer.test.tsx`) et montré dans `?kit` (section
  « Compositeur du Sondage »).
- `Badge` : son icône centrée et à 12 px dans tous les tons (`.has-icon`), pour les pastilles de la carte.
- Gradient : les noms des propositions coupés selon la place à leur coin (`labelRoom`), en 11 px, pour la carte à
  360 px.
- Branché dans la coque (`add-personal-apps`, fusionnée) : `PollApp` est le compositeur, contrôlé ; son brouillon et
  ses réglages vivent dans la mémoire de l'application (`useAppMemory('poll', 'draft' | 'settings')`) : un panneau
  rouvert les retrouve, la fermeture de l'application les oublie ; sans salon, un mot à la place. e2e : `run/apps-poll.mjs`
  envoie un sondage depuis l'application. Une activité ne cache plus que la mise en page de sa propre scène
  (`.room-stage .stage-grid`), pas celle d'une application.
