## 1. Spécification

- [x] 1.1 [spec] `poll-activity` : « Sondage continué dans le chat » modifiée ; « Sondage envoyé dans le chat »,
      « Minimum de votes », « Fin d'un sondage du chat », « Carte du sondage dans le chat », « Compositeur du Sondage »

## 2. Protocole

- [ ] 2.1 [shared] `poll:post` (la composition de `poll:publish`, plus `seconds`, `secret`, `min`), `LIMITS.polls` ;
      `ChatPollView` (`author`, `min`, `count`, `mine`, `validated`…, toujours envoyés) ; empreintes mises à jour

## 3. Serveur

- [ ] 3.1 [server] `PollDrafts` : la construction d'un sondage (validation, images) partagée par `poll:publish` et
      `poll:post`
- [ ] 3.2 [server] `ChatPolls` indépendant de l'activité : sondages ouverts par message, réarmés au démarrage ;
      `post` (minimum par défaut, borné), réponse, fin par l'auteur seul, fermeture quand tous ont répondu, auteur qui
      départage, validé ou non
- [ ] 3.3 [server] Vues par joueur : `chatPollView(cp, moi)`, `emitEach` pour les messages d'un sondage, historique
      construit pour celui qui le demande
- [ ] 3.4 [server] Tests : `poll:post` par un non-hôte, validation, minimum par défaut et borné, fin par l'auteur seul,
      départage par l'auteur, sondages en parallèle, fermeture non validée, limite de débit, `mine` par joueur

## 4. Interface

- [ ] 4.1 [web] La carte du chat : pastilles des réglages, jauge du minimum, qui a répondu, ma réponse, fin par
      l'auteur, validé / non validé, texte neutre
- [ ] 4.2 [web] Clavier : choix en radio, gradient aux flèches et Entrée, `aria-valuetext`
- [ ] 4.3 [web] `PollComposer` (`features/poll/compose/`) : composition, « Envoi dans le chat », résumé, remise à zéro
      gardant durée et secret ; tests
- [ ] 4.4 [web] 360 px : gradient 2D à 8 longues propositions lisible dans la carte

## 5. Vérification

- [ ] 5.1 [e2e] `polls` adaptée (fin par l'auteur, ma réponse, minimum, clavier) et une étape `poll:post` ; captures
      (choix et gradient 2D avant / après réponse, fermé validé / non validé, 360 px, clair et sombre, compositeur)
- [ ] 5.2 `pnpm check`, `pnpm build`, `openspec validate add-poll-app --strict`
