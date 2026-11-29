## 1. Spécification

- [x] 1.1 [spec] Exigences « Modifier son message », « Modification vérifiée par le serveur », « Marque d'un message
      modifié » (`chat-activity`) ; `add-mentions` (une modification revérifie les mentions) ; `add-message-times` (la
      marque) ; décisions dans `design.md`

## 2. Protocole et serveur

- [ ] 2.1 [shared] `message-edit.ts` : `EDIT_WINDOW`, `editCheck` (tests aux bornes) ; `chat:edit`,
      `MessageView.editedAt`, l'événement `message-edited` ; empreintes du protocole
- [ ] 2.2 [server] `messages.edited_at` (migration `0004`) ; `ChatService.edit` (texte, mentions, aperçu, `editedAt`),
      la reprise `since` qui rafraîchit la fenêtre de modification
- [ ] 2.3 [server] `ChatRoom.edit` et `chat:edit` (auteur, sorte, délai, mentions revérifiées, débit) ; l'événement
      avec la citation ; `test/message-edit.test.ts` (auteur seul, 5 minutes avec l'heure d'envoi reculée en base,
      mentions, citations, événement, reprise)

## 3. Interface

- [ ] 3.1 [web] Le store : `message-edited` remplace le message à sa place et la citation de ses réponses (test)
- [ ] 3.2 [web] Le crayon dans la barre (icône `pencil`, « Modifier »), `useEditable` (un seul minuteur), la barre
      visible au focus (tests)
- [ ] 3.3 [web] Le mode modification : `EditBar`, le champ prérempli, Échap / ✕, brouillon mis de côté, réponse et
      image exclues, l'envoi `chat:edit` (test de composant)
- [ ] 3.4 [web] La marque « (modifié à HH:MM) » (`Timestamp`) (test)

## 4. Vérification

- [ ] 4.1 [e2e] `run/message-edit.mjs` : A modifie (crayon, barre, champ prérempli), B voit le texte et la marque ;
      la citation d'une réponse suit ; « @Hugo » ajouté le marque chez B ; pas de crayon sur les messages de B ; l'horloge
      de A avancée de 5 minutes : plus de crayon ; captures (360 px et largeur habituelle, clair et sombre)
- [ ] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e vertes
