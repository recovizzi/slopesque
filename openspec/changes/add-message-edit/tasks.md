## 1. Spécification

- [x] 1.1 [spec] Exigences « Modifier son message », « Modification vérifiée par le serveur », « Marque d'un message
      modifié » (`chat-activity`) ; `add-mentions` (une modification revérifie les mentions) ; `add-message-times` (la
      marque) ; décisions dans `design.md`

## 2. Protocole et serveur

- [x] 2.1 [shared] `message-edit.ts` : `EDIT_WINDOW`, `editCheck` (tests aux bornes) ; `chat:edit`,
      `MessageView.editedAt`, l'événement `message-edited` ; empreintes du protocole
- [x] 2.2 [server] `messages.edited_at` (migration `0004`) ; `ChatService.edit` (texte, mentions, aperçu, `editedAt`),
      la reprise `since` qui rafraîchit la fenêtre de modification
- [x] 2.3 [server] `ChatRoom.edit` et `chat:edit` (auteur, sorte, délai, mentions revérifiées, débit) ; l'événement
      avec la citation ; `test/message-edit.test.ts` (auteur seul, 5 minutes avec l'heure d'envoi reculée en base,
      mentions, citations, événement, reprise)

## 3. Interface

- [x] 3.1 [web] Le store : `message-edited` remplace le message à sa place et la citation de ses réponses (test)
- [x] 3.2 [web] Le crayon dans la barre (icône `pencil`, « Modifier »), `useEditable` (un seul minuteur), la barre
      visible au focus (tests)
- [x] 3.3 [web] Le mode modification : `EditBar`, le champ prérempli, Échap / ✕, brouillon mis de côté, réponse et
      image exclues, l'envoi `chat:edit` (test de composant)
- [x] 3.4 [web] La marque « (modifié à HH:MM) » (`Timestamp`) (test)

## 4. Vérification

- [x] 4.1 [e2e] `run/message-edit.mjs` : A modifie (crayon, barre, champ prérempli), B voit le texte et la marque ;
      la citation d'une réponse suit ; « @Hugo » ajouté le marque chez B ; pas de crayon sur les messages de B ; l'horloge
      de A avancée de 5 minutes : plus de crayon ; captures (360 px et largeur habituelle, clair et sombre)
- [x] 4.2 [check] `pnpm check`, `pnpm build`, les cinq suites e2e vertes

## 5. Retirer l'image, des emoji pendant la modification (2026-11-29)

- [x] 5.1 [spec] « Retirer l'image de son message », le « + » des emoji, l'image déposée refusée, la suppression en
      base et dans le stockage ; décision 8 de `design.md`
- [x] 5.2 [shared] `editCheck` (une image sans texte modifiable, pas `removed`) ; `chat:edit.removeMedia`, la sorte
      `removed`, `MediaView.removed`, `Quote.removed` ; empreintes ; tests (dont `COUNTED_KINDS` sans `removed`)
- [x] 5.3 [server] `ChatRoom.edit` / `ChatService.edit` : le retrait (texte gardé : `text` ; sinon `removed`), le texte
      vide refusé sans image ; `MediaService.discard` (extrait de `media:delete`) ; l'image du chat supprimée si plus
      aucun message ne la montre, le sticker et le GIF détachés ; `test/message-edit-media.test.ts`
- [x] 5.4 [web] `MenuItem.tip` (kit, test) ; le « + » pendant la modification (Emoji seul) ; l'image déposée refusée ;
      la barre de modification avec l'image, ✕ puis la flèche « Remettre l'image » ; « Image retirée » dans la liste et les citations ;
      tests
- [x] 5.5 [e2e] `run/message-edit.mjs` : une image envoyée, retirée dans les 5 minutes, « Image retirée » chez B et
      dans la citation ; le « + » : Emoji actif, Fichier / Sticker / GIF grisés ; captures
- [x] 5.7 [web] retours de l'utilisateur : l'infobulle au-dessus des menus et des fenêtres (`--z-tip` après `--z-modal`) ;
      la pièce retirée : une image vide et, au même coin, la flèche « Remettre l'image » (`Thumb.onRestore`, icône
      `undo`, infobulle de la bibliothèque), le ✕ de la barre toujours visible à 360 px ; tests, kit, e2e
- [ ] 5.6 [check] `pnpm check`, `pnpm build`, la suite e2e `run`

## 6. La flèche du haut (2026-11-30)

- [x] 6.1 [spec] « Modifier son message » : ↑ dans le champ vide modifie mon dernier message encore modifiable
- [x] 6.2 [web] `useDraft` : ↑ (champ vide, pas de suggestions, ni modification ni réponse) → le dernier de
      `editableIds` ; tests
- [x] 6.3 [e2e] `run/message-edit.mjs` : ↑ ouvre la modification du dernier message, Entrée l'enregistre ; ↑ sans
      message modifiable ne fait rien
