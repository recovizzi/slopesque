## 1. Recherche et spécification

- [x] 1.1 [spec] Ce que l'identifiant de compte expose aujourd'hui, comparaison (A) identifiant public, (B) numéro
      de membre, (C) dérivé non réversible, (D) identifiant actuel ; choix (D) (`design.md`, décision 1)
- [x] 1.2 [spec] Exigences « Mentionner un joueur », « Mentions vérifiées par le serveur », « Affichage d'une
      mention », « Mentions et extension publiée » (`chat-activity` ; cette dernière retirée le 2026-11-29 avec la
      compatibilité avec 0.1.0 : `update-protocol-v2`)

## 2. Protocole et serveur

- [x] 2.1 [shared] `mentions.ts` : `MAX_MENTIONS`, `findMentions`, `checkMentions`, `mentionsOf` (tests) ; champ
      facultatif `mentions` dans `chat:send`, `chat:media`, `chat:gif`, `sticker:send` ; empreintes du protocole
      mises à jour (ajouts seulement) ; obligatoire depuis le 2026-11-29 (`update-protocol-v2`)
- [x] 2.2 [server] `ChatRoom.mentions` : membres du salon, refus d'un inconnu, mentions gardées dans `messages.data`
      (aucune migration) ; `test/mentions.test.ts` (identifiant inventé, joueur d'un autre salon, place fausse,
      renommage, aucun code ni HMAC envoyé)

## 3. Interface

- [x] 3.1 [web] `lib/mentions.ts` `mentionsMe` (tests) ; `lib/rich-text.ts` et `RichText` : le segment mention
      (`.msg-mention`, `is-me`, `is-gone`), section du kit
- [x] 3.2 [web] Le champ : « @ » dans les suggestions, Tab / Entrée, le membre choisi l'emporte ; l'envoi porte
      `mentions` (test de composant)
- [x] 3.3 [web] La liste : pseudo actuel et couleur, compte supprimé grisé, `is-mention` pour moi (test de
      composant) ; le chat gardé sur l'appareil garde les mentions (test)

## 4. Vérification

- [x] 4.1 [e2e] `run` : A tape « @ », choisit B, envoie ; B voit le message marqué ; B se renomme, A voit le nouveau
      pseudo ; aucun identifiant ni code dans le texte ; captures (suggestions, mention, mention de moi, après
      renommage ; 360 px et largeur habituelle, clair et sombre)
- [x] 4.2 [check] `pnpm check` et les cinq suites e2e vertes

## 5. Citations (décision de l'utilisateur, 2026-11-29)

- [x] 5.1 [spec] « Affichage d'une mention » : les citations, le pseudo actuel sans couleur ; scénario « Un renommage
      suivi jusque dans les citations » (`design.md`, décision 6)
- [x] 5.2 [server] `quote()` joint `Quote.mentions` (celles qui tiennent dans les 200 caractères) ;
      `test/mentions.test.ts`
- [x] 5.3 [web] `quoteMarks`, `RichText` `plainMentions` ; la citation d'une réponse, sa bulle et la barre de la
      réponse en cours (tests de composant, section du kit)
- [x] 5.4 [e2e] `run/mentions.mjs` : Hugo répond, se renomme ; les deux voient le nouveau pseudo dans le message et,
      sans couleur, dans la citation ; captures (clair et sombre)

## 6. Modification d'un message (`add-message-edit`, 2026-11-29)

- [x] 6.1 [spec] « Mentions vérifiées par le serveur » : une modification revérifie et remplace les mentions ; scénario
      « Une mention ajoutée par une modification » (fait dans `add-message-edit`)

## 7. Mentions spéciales @everyone et @activity (demande de l'utilisateur, 2026-11-29)

- [x] 7.1 [spec] Exigence « Mentions spéciales @everyone et @activity » : les participants par activité, figés à l'envoi
      (`design.md`, décision 7)
- [x] 7.2 [shared] `mentions.ts` : `{ special, at, len }`, `data.participants`, `findMentions` / `checkMentions` (4ᵉ
      argument facultatif) / `mentionsOf` / `participantsOf`, et le prédicat unique `mentionsMe`, étendu (tests) ; le schéma
      des intentions accepte `{ special, at }`
- [x] 7.3 [server] `Activity.participants` (les places tenues d'une table de cartes ; sinon les présents), figés par
      `ChatRoom.mentions` sans l'auteur ; `test/mentions.test.ts` (validation, table de cartes, activité commune)
- [x] 7.4 [web] Les suggestions (« @everyone », « @activity » et leur aide, en tête), le surlignage en couleur d'accent,
      `is-mention` par `mentionsMe` ; tests, section du kit
- [x] 7.5 [e2e] `run/special-mentions.mjs` (à la suite de `run/mentions.mjs`) : « @everyone » marqué chez B ; « @activity » pendant une partie de cartes, B assis
      marqué ; captures (clair et sombre, 360 px et largeur habituelle)
- [x] 7.6 [server] `POST /api/unread` : les messages à « @everyone », ou à « @activity » dont je suis un participant
      figé, rangés d'abord comme une mention de moi (avant la limite de 10 lignes) ; `test/unread.test.ts`

## 8. Une réponse à mon message me mentionne (décision de l'utilisateur, 2026-11-29)

- [x] 8.1 [spec] Exigence « Une réponse à mon message me mentionne » (`design.md`, décision 8) ; `add-unread-badge`
- [x] 8.2 [shared] `mentionsMe` : `reply.from === moi` (tests) ; [server] `POST /api/unread` joint l'auteur cité, rangé
      d'abord (test) ; [web] le marquage `is-mention` (test de composant) ; [e2e] `run/unread.mjs`
