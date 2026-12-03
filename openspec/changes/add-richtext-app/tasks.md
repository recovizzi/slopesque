## 1. Spécification

- [x] 1.1 [spec] `richtext-app` ; `chat-activity` (« Document dans le chat », « Lire un document en entier ») ;
      `personal-apps` (registre) ; `ui-library` (bascule, menu à droite, fenêtre de lecture) ; décisions dans
      `design.md`, choix par défaut dans `proposal.md`

## 2. Protocole

- [ ] 2.1 [shared] `rich-doc.ts` : schéma zod v1, `RICH_DOC_LIMITS`, `checkDoc`, `docText` (texte et mentions),
      `docChars`, `docTitle`, `docMedia`, `renameEmojiInDoc` ; tests
- [ ] 2.2 [shared] Message `doc` ; `doc:post`, `doc:edit-open`, `doc:edit` ; `DOC_EDIT_WINDOW`, `editCheck` du
      document, `docSaveCheck` ; `COUNTED_KINDS` ; empreintes de `protocol.test.ts` mises à jour exprès

## 3. Serveur

- [ ] 3.1 [server] Migration `0012` (`messages.edit_opened_at`)
- [ ] 3.2 [server] `activities/richtext/` : envoyer (validation, médias, mentions), ouvrir la modification,
      enregistrer ; images gardées une semaine de plus
- [ ] 3.3 [server] Vue d'un document (`pictures`, titre affiché), citation, reprise du chat (30 min), `chat:edit`
      refusé ; renommage d'emoji et suppression de sticker suivis ; non-lus
- [ ] 3.4 [server] Tests contre le vrai serveur (`test/richtext.test.ts`)

## 4. Bibliothèque

- [ ] 4.1 [web] Icônes de mise en forme ; `IconButton` `pressed` ; `Menu` `side="right"`, `MenuItem` `keys` ;
      `Reader` ; `?kit` et tests

## 5. Rendu et chat

- [ ] 5.1 [web] `features/richtext/view/` : le document rendu par React (blocs, passages, médias, mentions, liens) ;
      `model.ts` (compte, résumé, médias) ; tests
- [ ] 5.2 [web] La carte dans le chat (`DocCard`), le lecteur (`DocReader` : réactions, Réagir, Répondre, liens,
      visionneuse, en direct) ; citation ; tests

## 6. L'application

- [ ] 6.1 [web] Dépendances Tiptap 3 (MIT) ; l'éditeur, conversions (`convert.ts`) et tests ; exception `DOM_BUILD`
- [ ] 6.2 [web] La barre B (styles, marques, listes, blocs, insérer, historique, « ⋯ »), lien (Ctrl+K)
- [ ] 6.3 [web] Médias : image (fichier, collage, dépôt), GIF, sticker, emoji, mention ; barre du média (tailles,
      alignement, légende, remplacer, retirer, déplacer)
- [ ] 6.4 [web] Compteur et limite, brouillon, Effacer, Aperçu, Envoyer, hors ligne
- [ ] 6.5 [web] Modifier : bandeau, mise de côté du brouillon, Annuler / Enregistrer ; depuis la carte et le crayon
- [ ] 6.6 [web] Registre : prête ; tests de composant

## 7. Vérification

- [ ] 7.1 [e2e] `run/richtext-app.mjs` : écrire (titre, gras, liste, mention, image), aperçu, envoi, carte chez
      l'autre, lecture, mention, case en lecture seule, modification, 360 px ; captures
- [ ] 7.2 [check] `openspec validate add-richtext-app --strict`, `pnpm check`, `pnpm build`, les cinq suites e2e,
      captures du kit
